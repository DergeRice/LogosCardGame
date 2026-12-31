export function cardArt(face:string,lang:string){
 const dir=['en','ja','zh-TW'].includes(lang)?lang+'/':'';
 return '/cards/'+dir+face+'.webp';
}
