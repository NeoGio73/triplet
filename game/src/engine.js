// Renderer, quality tiers and the post-processing pipeline, from Daughter (src/engine.js).
// The tier system is unchanged (handoff section 5). The look is changed for a lit ship rather than a dark facility:
// no lens distortion, film grain, colour fringing or colour grade, and a light vignette. What each tier turns on
// follows the table in handoff section 5:
//   Ultra   screen-space GI and reflections, light shafts through the window, bloom, temporal anti-aliasing
//   High    ambient occlusion and reflections at half resolution, light shafts, bloom
//   Medium  bloom, FXAA (its ambient occlusion will be baked in Blender in the art pass), fewer stars
//   Low     no post effects, 0.6 render scale, no shadows, fewer stars
// Flat (no 3D at all) is not a tier here: it is a separate front end (src/flat.js).

import * as THREE from 'three/webgpu';
import {
	pass, mrt, output, normalView, diffuseColor, velocity, roughness, vec2, vec4, float, uniform,
	packNormalToRGB, unpackRGBToNormal, sample, renderOutput, screenUV, screenSize, Fn, mix,
	smoothstep, length, max, min, abs
} from 'three/tsl';
import { ssgi } from 'three/addons/tsl/display/SSGINode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { ssr } from 'three/addons/tsl/display/SSRNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
// bloom thresholds sit above the white walls' brightness (the art pass), so only lights, light strips and stars glow
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { gaussianBlur } from 'three/addons/tsl/display/GaussianBlurNode.js';
import { LAYER_VOL } from './ship.js';

export const TIERS = {
	ultra: {
		label: 'Ultra', scale: 1.0, minScale: 0.8, maxDpr: 2, variant: 'full', shadow: 2048, volume: { steps: 16, res: 1.0 },
		ao: 'ssgi', ssr: { quality: 0.6, res: 1.0 }, aa: 'traa', bloom: { strength: 0.45, radius: 0.5, threshold: 1.6, res: 1.0 }, stars: 1.0
	},
	high: {
		label: 'High', scale: 1.0, minScale: 0.8, maxDpr: 2, variant: 'full', shadow: 1024, volume: { steps: 10, res: 0.5 },
		ao: 'gtao', ssr: { quality: 0.35, res: 0.5 }, aa: 'traa', bloom: { strength: 0.45, radius: 0.5, threshold: 1.6, res: 0.5 }, stars: 1.0
	},
	medium: {
		label: 'Medium', scale: 0.85, minScale: 0.75, maxDpr: 1.25, variant: 'med', shadow: 512, volume: null,
		ao: null, ssr: null, aa: 'fxaa', bloom: { strength: 0.4, radius: 0.45, threshold: 1.6, res: 0.5 }, stars: 0.5
	},
	low: {
		label: 'Low', scale: 0.6, minScale: 0.5, maxDpr: 1, variant: 'low', shadow: 0, volume: null,
		ao: null, ssr: null, aa: null, bloom: null, stars: 0.5
	}
};
export const ORDER = [ 'low', 'medium', 'high', 'ultra' ];

export async function initRenderer( forceWebGL ) {

	const renderer = new THREE.WebGPURenderer( { antialias: false, forceWebGL, powerPreference: 'high-performance' } );
	await renderer.init();
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1.0;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;
	return renderer;

}

export function createPipeline( renderer, scene, camera, S ) {

	const pipeline = new THREE.RenderPipeline( renderer );
	pipeline.outputColorTransform = false;

	const U = {
		vignette: uniform( 0.35 ), volIntensity: uniform( 0.04 ), denoise: uniform( 0.6 ),
		fade: uniform( 1 ) // scene fades (time-lapses, the airlock)
	};
	const volLayer = new THREE.Layers(); volLayer.disableAll(); volLayer.enable( LAYER_VOL );
	let disposables = [];

	function build( T ) {

		for ( const d of disposables ) d?.dispose?.();
		disposables = [];

		const scenePass = pass( scene, camera );
		disposables.push( scenePass );
		const outs = { output };
		if ( T.ao || T.ssr ) outs.normal = vec4( packNormalToRGB( normalView ), roughness );
		if ( T.ao === 'ssgi' ) outs.diffuseColor = diffuseColor;
		if ( T.aa === 'traa' ) outs.velocity = velocity;
		if ( Object.keys( outs ).length > 1 ) scenePass.setMRT( mrt( outs ) );
		for ( const k of [ 'normal', 'diffuseColor' ] ) if ( outs[ k ] ) scenePass.getTexture( k ).type = THREE.UnsignedByteType;

		const color = scenePass.getTextureNode( 'output' );
		const depth = scenePass.getTextureNode( 'depth' );
		const normal = outs.normal ? sample( uv => unpackRGBToNormal( scenePass.getTextureNode( 'normal' ).sample( uv ) ) ) : null;

		let hdr = color;

		if ( T.ao === 'ssgi' ) {

			const gi = ssgi( color, depth, normal, camera );
			gi.sliceCount.value = 2; gi.stepCount.value = 8; gi.radius.value = 4;
			disposables.push( gi );
			const diffuse = scenePass.getTextureNode( 'diffuseColor' );
			hdr = vec4( color.rgb.mul( gi.getAONode() ).add( diffuse.rgb.mul( gi.getGINode().rgb ) ), color.a );

		} else if ( T.ao === 'gtao' ) {

			const aoPass = ao( depth, normal, camera );
			aoPass.resolutionScale = 0.5;
			disposables.push( aoPass );
			const aoVal = aoPass.getTextureNode().sample( screenUV ).r;
			hdr = vec4( color.rgb.mul( mix( float( 1 ), aoVal, 0.85 ) ), color.a );

		}

		if ( T.ssr ) {

			const rough = scenePass.getTextureNode( 'normal' ).a;
			const s = ssr( color, depth, normal, { metalnessNode: float( 0 ), roughnessNode: rough, reflectNonMetals: true, camera } );
			s.quality.value = T.ssr.quality; s.maxDistance.value = 6; s.thickness.value = 0.03;
			if ( s.resolutionScale !== undefined ) s.resolutionScale = T.ssr.res;
			disposables.push( s );
			hdr = vec4( hdr.rgb.add( s.rgb ), 1 );

		}

		if ( T.volume ) {

			const vp = pass( scene, camera, { depthBuffer: false } );
			vp.setLayers( volLayer );
			vp.setResolutionScale( T.volume.res );
			disposables.push( vp );
			S.volMat.steps = T.volume.steps;
			S.volMat.depthNode = depth.sample( screenUV );
			S.volMat.needsUpdate = true;
			hdr = vec4( hdr.rgb.add( gaussianBlur( vp, U.denoise ).rgb.mul( U.volIntensity ) ), 1 );

		}

		if ( T.aa === 'traa' ) {

			const vel = scenePass.getTextureNode( 'velocity' );
			const t = traa( hdr, depth, vel, camera );
			disposables.push( t );
			hdr = t;

		}

		if ( T.bloom ) {

			const b = bloom( hdr, T.bloom.strength, T.bloom.radius, T.bloom.threshold );
			b.setResolutionScale( T.bloom.res );
			disposables.push( b );
			hdr = vec4( hdr.rgb.add( b.rgb ), 1 );

		}

		let out = renderOutput( hdr );
		if ( T.aa === 'fxaa' ) out = fxaa( out );

		// a light vignette and the scene fade; on Low the vignette is left out too
		const useVignette = !! T.bloom;
		const finish = Fn( () => {

			const col = out.rgb.toVar();
			if ( useVignette ) {

				const asp = screenSize.x.div( screenSize.y );
				const p = screenUV.sub( 0.5 ).mul( 2 ).mul( vec2( asp, 1 ) );
				const half = vec2( asp.mul( 0.92 ), 0.9 ), rr = float( 0.6 );
				const qd = abs( p ).sub( half ).add( rr );
				const sd = length( max( qd, vec2( 0 ) ) ).add( min( max( qd.x, qd.y ), 0 ) ).sub( rr );
				const edge = float( 1 ).sub( smoothstep( - 0.6, 0.08, sd ) );
				col.mulAssign( mix( float( 1 ), edge, U.vignette ) );

			}

			col.mulAssign( U.fade );
			return vec4( col, 1 );

		} )();

		pipeline.outputNode = finish;
		pipeline.needsUpdate = true;

	}

	return { pipeline, U, build };

}
