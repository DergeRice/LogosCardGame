/// <reference path="../adsetting/unity-native.d.ts" />

export function isUnityWebView(){
 return navigator.userAgent.includes('LogosUnityWebView/')||Boolean(window.LogosNative);
}
