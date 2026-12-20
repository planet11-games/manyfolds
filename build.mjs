import {build} from 'esbuild'
import fs from 'node:fs'
const js=(await build({entryPoints:['main.js'],loader:{'.glsl':'text'},bundle:true,minify:true,write:false})).outputFiles[0].text
fs.mkdirSync('dist',{recursive:true})
fs.writeFileSync('dist/index.html',fs.readFileSync('template.html','utf8').replace('/*bundle*/',()=>js))
