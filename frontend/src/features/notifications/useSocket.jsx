import { useEffect } from 'react';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import { Bell, CheckCircle2, MessageCircle, Vote, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/store/authStore.js';
import axiosClient from '@/api/axiosClient.js';

const endpoint=(import.meta.env.VITE_API_URL||'').replace(/\/+$/,'')||window.location.origin;
const icons={proposal_approved:CheckCircle2,proposal_rejected:CheckCircle2,proposal_changes_requested:Bell,voting:Vote,comment_reply:MessageCircle,progress:Wallet,announcement:Bell};

export function useSocket(){
 const token=useAuthStore(s=>s.accessToken);const user=useAuthStore(s=>s.user);const queryClient=useQueryClient();
 useEffect(()=>{
  if(!token||!user)return undefined;
  const socket=io(endpoint,{auth:{token},transports:['websocket','polling'],reconnection:true,reconnectionAttempts:Infinity,reconnectionDelay:800,reconnectionDelayMax:10000,randomizationFactor:0.5});
  let refreshing=false;
  const onConnectError=async(error)=>{
   if(refreshing||!/(token|auth|expired|invalid)/i.test(error.message||''))return;
   refreshing=true;
   try{const response=await axiosClient.post('/auth/refresh-token',{});const next=response.data?.data?.accessToken;if(!next)throw new Error('Refresh token response did not include an access token.');useAuthStore.getState().setAccessToken(next);socket.auth={token:next};socket.connect();}
   catch{useAuthStore.getState().setSessionExpired(true);useAuthStore.getState().clearSession();}
   finally{refreshing=false;}
  };
  const onNotification=(notification)=>{
   queryClient.invalidateQueries({queryKey:['notification-unread-count']});queryClient.invalidateQueries({queryKey:['notifications']});
   const Icon=icons[notification.type]||Bell;const target=typeof notification.link==='string'&&notification.link.startsWith('/')?notification.link:'/notifications';
   toast.custom((t)=><div className={`pointer-events-auto w-full max-w-sm rounded-2xl border border-civic-line bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900 ${t.visible?'animate-enter':'animate-leave'}`}><div className="flex items-start gap-3"><span className="rounded-xl bg-teal-50 p-2 text-civic-teal"><Icon size={19}/></span><div className="min-w-0 flex-1"><p className="font-semibold text-civic-ink dark:text-white">{notification.title||'New update'}</p><p className="mt-1 line-clamp-2 text-sm text-civic-muted dark:text-slate-300">{notification.message}</p><Link to={target} onClick={()=>toast.dismiss(t.id)} className="mt-2 inline-block text-sm font-semibold text-civic-blue underline dark:text-sky-300">View update</Link></div><button aria-label="Dismiss notification" onClick={()=>toast.dismiss(t.id)} className="text-civic-muted">×</button></div></div>,{duration:7000,position:'top-right'});
  };
  socket.on('notification:new',onNotification);
  socket.on('connect_error',onConnectError);
  return ()=>{socket.off('notification:new',onNotification);socket.off('connect_error',onConnectError);socket.disconnect();};
 },[token,user,queryClient]);
}
