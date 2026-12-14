export const esDesktop: Record<string,string> = {
 gameTitle:'windows.old', chapterTitle:'Capítulo 1 · La silla vacía y la grabadora',
 start:'Inicio', startGame:'Comenzar', continueGame:'Continuar', newGame:'Empezar una partida nueva',
 computer:'Mi PC', documents:'Mis documentos', recycle:'Papelera de reciclaje', exam:'Repaso del examen',
 photos:'Fotos de graduación', recordings:'Grabaciones de inglés', music:'Música local', minesweeper:'Buscaminas', oo:'QQ',
 explorer:'Explorador de Windows', notepad:'Bloc de notas', imageViewer:'Visor de imágenes', recorder:'Grabadora de sonidos',
 mediaPlayer:'Reproductor de Windows Media', localChat:'Historial local de QQ',
};

const virtualFolderNamesEs:Record<string,string>={
 '桌面':'Escritorio','我的文档':'Mis documentos','我的图片':'Mis imágenes','高考复习':'Repaso del examen',
 '毕业照片':'Fotos de graduación','英语录音':'Grabaciones de inglés','本地音乐':'Música local',
};
export function localizeVirtualPath(path:string):string{return path.split('/').map((part)=>virtualFolderNamesEs[part]??part).join(' › ')}
