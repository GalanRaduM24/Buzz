import React from 'react';
import {Composition,Still,Folder} from 'remotion';
import {Film,ShortFilm,Thumbnail,Hook,Problem,ProductReveal,Intelligence,Creativity,Creators,Impact,Closing} from './Film';
export const Root=()=> <>
<Composition id="BuzzLaunch75" component={Film} width={1920} height={1080} fps={30} durationInFrames={2250} defaultProps={{vertical:false}}/>
<Composition id="BuzzLaunch30" component={ShortFilm} width={1920} height={1080} fps={30} durationInFrames={900}/>
<Composition id="BuzzVertical" component={Film} width={1080} height={1920} fps={30} durationInFrames={2250} defaultProps={{vertical:true}}/>
<Still id="BuzzThumbnail" component={Thumbnail} width={1920} height={1080}/>
<Folder name="Scenes">
<Composition id="Hook" component={Hook} width={1920} height={1080} fps={30} durationInFrames={222}/>
<Composition id="CultureGap" component={Problem} width={1920} height={1080} fps={30} durationInFrames={221}/>
<Composition id="ProductReveal" component={ProductReveal} width={1920} height={1080} fps={30} durationInFrames={222}/>
<Composition id="TrendIntelligence" component={Intelligence} width={1920} height={1080} fps={30} durationInFrames={332}/>
<Composition id="CreativeStudio" component={Creativity} width={1920} height={1080} fps={30} durationInFrames={443}/>
<Composition id="CreatorEconomy" component={Creators} width={1920} height={1080} fps={30} durationInFrames={332}/>
<Composition id="BusinessImpact" component={Impact} width={1920} height={1080} fps={30} durationInFrames={222}/>
<Composition id="Closing" component={Closing} width={1920} height={1080} fps={30} durationInFrames={256}/>
</Folder></>;
