import {useEffect,useState} from 'react';
export default function ThemeChoice(){
 const [choice,setChoice]=useState(()=>{try{const value=localStorage.getItem('mexty-appearance');return ['light','dark','system'].includes(value)?value:'system';}catch{return 'system';}});
 useEffect(()=>{const media=matchMedia('(prefers-color-scheme: dark)');const apply=()=>{const theme=choice==='system'?(media.matches?'dark':'light'):choice;document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme;};apply();try{localStorage.setItem('mexty-appearance',choice);}catch{}media.addEventListener('change',apply);return()=>media.removeEventListener('change',apply);},[choice]);
 return <label className="mexty-appearance">Appearance <select aria-label="Appearance" value={choice} onChange={event=>setChoice(event.target.value)}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>;
}
