import {createRoot} from 'react-dom/client'
import {Week14, Trial14} from '../app/v14'

createRoot(document.getElementById('lab')!).render(<Week14 portable/>)
createRoot(document.getElementById('trial')!).render(<Trial14/>)
const player=document.querySelector('video')!
const cue=document.createElement('track')
cue.label='English'
cue.srclang='en'
cue.kind='captions'
cue.default=true
cue.src=URL.createObjectURL(new Blob([document.getElementById('captions')!.textContent!],{type:'text/vtt'}))
player.appendChild(cue)
for(const button of document.querySelectorAll<HTMLButtonElement>('[data-time]')){
 button.onclick=()=>{
   player.currentTime=Number(button.dataset.time)
   player.play().catch(()=>player.focus())
 }
}
