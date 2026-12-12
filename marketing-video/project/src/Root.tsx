import React from 'react';
import {Composition,AbsoluteFill} from 'remotion';
const Empty=()=> <AbsoluteFill style={{background:'#151515',color:'#e8ff47',justifyContent:'center',alignItems:'center',fontSize:100,fontFamily:'sans-serif'}}>Buzz — production preview</AbsoluteFill>;
export const Root=()=> <Composition id="BuzzLaunch75" component={Empty} width={1920} height={1080} fps={30} durationInFrames={2250}/>;
