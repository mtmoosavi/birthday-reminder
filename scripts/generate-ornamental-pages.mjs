import fs from 'node:fs';
const source=fs.readFileSync('visual-review/v0-d-boards.html','utf8').replace(/\n<!-- VISUAL_FINISH -->[\s\S]*?<!-- END_VISUAL_FINISH -->/g,'');
const scripts=fs.readFileSync('visual-review/ornamental-pages.js','utf8');
const output=source.replace('</head>','<link rel="stylesheet" href="ornamental-pages.css"></head>').replace('</body>',`<script>${scripts}</script></body>`);
fs.writeFileSync('visual-review/ornamental-pages.html',output);
fs.writeFileSync('visual-review/ornamental-light.html',output.replace("const mode=new URLSearchParams(location.search).get('mode')==='light'?'light':'dark';", "const mode=new URLSearchParams(location.search).get('mode')==='dark'?'dark':'light';"));
