import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Flag, Heart, MessageCircle, Pencil, Send, Trash2, X } from 'lucide-react';
import axiosClient from '@/api/axiosClient.js';
import AIBadge from '@/components/AIBadge.jsx';
import { useAuthStore } from '@/store/authStore.js';
import { Button, Card, ConfirmDialog, EmptyState, Modal, Skeleton, Textarea } from '@/components/ui/index.jsx';
import { formatDateTime } from '@/utils/formatters/index.js';

const apiBase = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const unwrap = (r) => r?.data?.data;
const message = (e) => e?.response?.data?.message || e?.message || 'Please try again.';
const limit = 2000;

function CommentCard({ comment, user, onChanged, onReport }) {
  const qc = useQueryClient();
  const [replyText, setReplyText] = useState(''); const [replying, setReplying] = useState(false); const [editing, setEditing] = useState(false); const [body, setBody] = useState(comment.body || ''); const [error, setError] = useState(''); const [now, setNow] = useState(Date.now()); const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const authorId = typeof comment.author === 'object' ? comment.author?._id : comment.author;
  const mine = user?._id && String(authorId) === String(user._id);
  const remaining = Math.max(0, 15 * 60 * 1000 - (now - new Date(comment.createdAt || now).getTime()));
  const canEdit = mine && comment.status === 'visible' && remaining > 0;
  const actions = useMutation({ mutationFn: ({ type, value }) => {
    if (type === 'like') return axiosClient.post(`/comments/${comment._id}/like`);
    if (type === 'edit') return axiosClient.patch(`/comments/${comment._id}`, { body: value });
    if (type === 'delete') return axiosClient.delete(`/comments/${comment._id}`);
    if (type === 'reply') return axiosClient.post(`/comments/${comment._id}/replies`, { body: value });
    return null;
  }, onMutate: async ({ type, value }) => {
    if (type === 'like') {
      await qc.cancelQueries({ queryKey: ['comments', comment.proposal] });
      const previous = qc.getQueriesData({ queryKey: ['comments', comment.proposal] });
      qc.setQueriesData({ queryKey: ['comments', comment.proposal] }, (old) => {
        if (!old?.items) return old;
        const flip = (c) => c._id === comment._id ? { ...c, isLikedByMe: !c.isLikedByMe, likesCount: Math.max(0, (c.likesCount || 0) + (c.isLikedByMe ? -1 : 1)) } : { ...c, replies: (c.replies || []).map(flip) };
        return { ...old, items: old.items.map(flip) };
      });
      return { previous };
    }
    if (type === 'edit') { setEditing(false); setBody(value); }
    if (type === 'reply') { setReplying(false); setReplyText(''); }
    return undefined;
  }, onError: (e, _v, context) => { setError(message(e)); context?.previous?.forEach(([key, value]) => qc.setQueryData(key, value)); }, onSettled: () => { qc.invalidateQueries({ queryKey: ['comments', comment.proposal] }); onChanged?.(); } });
  const timeLeft = `${Math.floor(remaining / 60000)}:${String(Math.floor((remaining % 60000) / 1000)).padStart(2, '0')}`;
  const hidden = comment.status === 'hidden' || comment.status === 'removed';
  const authorName = typeof comment.author === 'object' ? comment.author?.name : 'Resident';
  return <article id={`comment-${comment._id}`} className="rounded-xl border border-civic-line p-4 dark:border-slate-700">
    {hidden ? <div className="flex items-center gap-2 text-sm italic text-civic-muted"><MessageCircle size={16} />This comment is {comment.status === 'removed' ? 'no longer available' : 'hidden pending review'}.</div> : <>
      <header className="flex flex-wrap items-center justify-between gap-2"><div className="font-semibold text-civic-ink dark:text-white">{authorName} <time className="ml-1 text-xs font-normal text-civic-muted">{formatDateTime(comment.createdAt)}{comment.editedAt ? ' · edited' : ''}</time></div>{mine && canEdit && <span className="text-xs text-civic-muted">Edit available {timeLeft}</span>}</header>
      {editing ? <div className="mt-3 space-y-2"><Textarea aria-label="Edit comment" maxLength={limit} value={body} onChange={(e) => setBody(e.target.value)} /><div className="flex gap-2"><Button loading={actions.isPending} onClick={() => actions.mutate({ type: 'edit', value: body })}>Save</Button><Button variant="secondary" onClick={() => { setBody(comment.body); setEditing(false); }}>Cancel</Button></div></div> : <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-civic-ink dark:text-slate-100">{comment.body}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2"><Button variant="ghost" className="min-h-8 px-2" disabled={!user} aria-label={comment.isLikedByMe ? 'Unlike comment' : 'Like comment'} onClick={() => actions.mutate({ type: 'like' })}><Heart size={16} fill={comment.isLikedByMe ? 'currentColor' : 'none'} />{comment.likesCount || 0}</Button>{user?.isResidencyVerified && !comment.parent && <Button variant="ghost" className="min-h-8 px-2" onClick={() => setReplying((v) => !v)}><MessageCircle size={16} />Reply</Button>}{mine && canEdit && <Button variant="ghost" className="min-h-8 px-2" onClick={() => setEditing(true)}><Pencil size={15} />Edit</Button>}{mine && <Button variant="ghost" className="min-h-8 px-2 text-red-700" onClick={() => setConfirmDelete(true)}><Trash2 size={15} />Delete</Button>}{user && !mine && <Button variant="ghost" className="min-h-8 px-2" onClick={() => onReport(comment)}><Flag size={15} />Report</Button>}</div>
      {replying && <form className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); if (replyText.trim()) actions.mutate({ type: 'reply', value: replyText.trim() }); }}><Textarea label="Write a reply" maxLength={limit} value={replyText} onChange={(e) => setReplyText(e.target.value)} /><div className="flex items-center justify-between text-xs text-civic-muted"><span>{replyText.length}/{limit}</span><Button type="submit" disabled={replyText.trim().length < 2} loading={actions.isPending}><Send size={15} />Post reply</Button></div></form>}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      {comment.replies?.length > 0 && <div className="mt-4 space-y-3 border-l-2 border-civic-line pl-4 dark:border-slate-700">{comment.replies.map((reply) => <CommentCard key={reply._id} comment={reply} user={user} onChanged={onChanged} onReport={onReport} />)}</div>}
    </>}
    <ConfirmDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} onConfirm={() => { setConfirmDelete(false); actions.mutate({ type: 'delete' }); }} title="Delete this comment?" description="Your comment will be removed from the discussion." confirmLabel="Delete comment" />
  </article>;
}

export default function CommentSection({ proposalId }) {
  const user = useAuthStore((s) => s.user); const verified = Boolean(user?.isResidencyVerified); const official = ['official', 'admin'].includes(user?.role);
  const qc = useQueryClient(); const [sort, setSort] = useState('newest'); const [page, setPage] = useState(1); const [body, setBody] = useState(''); const [reporting, setReporting] = useState(null); const [reason, setReason] = useState(''); const [reportError, setReportError] = useState(''); const [newComments, setNewComments] = useState(false); const [summary, setSummary] = useState(null); const [summaryError, setSummaryError] = useState('');
  const query = useQuery({ queryKey: ['comments', proposalId, sort, page], queryFn: async () => { const r = await axiosClient.get(`/proposals/${proposalId}/comments`, { params: { sort, page, limit: 10 } }); return { items: unwrap(r) || [], meta: r.data?.meta || {} }; } });
  useEffect(() => { const socket = io(apiBase || window.location.origin, { auth: { token: useAuthStore.getState().accessToken }, transports: ['websocket', 'polling'], reconnection: true }); const room = `proposal:${proposalId}`; socket.on('connect', () => socket.emit('join_room', room)); socket.on('comment:new', (event) => { if (String(event.proposalId?._id || event.proposalId || event.proposal) === String(proposalId)) setNewComments(true); }); return () => { socket.emit('leave_room', room); socket.disconnect(); }; }, [proposalId]);
  const create = useMutation({ mutationFn: () => axiosClient.post(`/proposals/${proposalId}/comments`, { body: body.trim() }), onMutate: async () => { const key = ['comments', proposalId, sort, page]; await qc.cancelQueries({ queryKey: key }); const previous = qc.getQueryData(key); const optimistic = { _id: `temp-${Date.now()}`, body: body.trim(), author: { _id: user?._id, name: user?.name }, createdAt: new Date().toISOString(), status: 'visible', replies: [], likesCount: 0, proposal: proposalId, optimistic: true }; qc.setQueryData(key, (old) => old ? { ...old, items: [optimistic, ...old.items] } : old); setBody(''); return { previous, key }; }, onError: (_e, _v, context) => context?.previous && qc.setQueryData(context.key, context.previous), onSettled: () => qc.invalidateQueries({ queryKey: ['comments', proposalId] }) });
  const report = useMutation({ mutationFn: () => axiosClient.post(`/comments/${reporting?._id}/report`, { reason }), onSuccess: () => { setReporting(null); setReason(''); setReportError(''); qc.invalidateQueries({ queryKey: ['comments', proposalId] }); }, onError: (e) => setReportError(message(e)) });
  const askSummary = async () => { setSummaryError(''); try { setSummary(unwrap(await axiosClient.post(`/ai/proposals/${proposalId}/summarize-comments`))); } catch (e) { setSummaryError(message(e)); } };
  const totalPages = query.data?.meta?.totalPages || 1;
  return <section className="space-y-5"><header className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold text-civic-ink dark:text-white">Community discussion</h2><p className="mt-1 text-sm text-civic-muted dark:text-slate-300">Share a constructive comment or respond to a neighbour.</p></div><label className="text-sm text-civic-muted">Sort by <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); setNewComments(false); }} className="ml-2 rounded-lg border border-civic-line bg-white p-2 text-civic-ink dark:border-slate-700 dark:bg-slate-900 dark:text-white"><option value="newest">Newest</option><option value="most_liked">Most liked</option></select></label></header>
    {newComments && <button className="sticky top-3 z-10 mx-auto block rounded-full bg-civic-blue px-4 py-2 text-sm font-semibold text-white shadow" onClick={() => { setPage(1); setNewComments(false); qc.invalidateQueries({ queryKey: ['comments', proposalId] }); }}>New comments · refresh discussion</button>}
    {official && <Card className="border-violet-200 dark:border-violet-900"><div className="flex flex-wrap items-center justify-between gap-3"><div><AIBadge/><p className="mt-2 font-bold text-civic-ink dark:text-white">Summary of discussion</p><p className="text-sm text-civic-muted">For official and admin review</p></div><Button variant="secondary" onClick={askSummary}>Generate summary</Button></div>{summaryError && <p role="status" className="mt-3 text-sm text-amber-800">{summaryError}</p>}{summary && <div className="mt-4 grid gap-3 sm:grid-cols-3"><div><b className="text-sm">Sentiment</b><p className="mt-1 text-sm">{summary.sentiment || 'Not provided'}</p></div><div><b className="text-sm">Key concerns</b><p className="mt-1 whitespace-pre-wrap text-sm">{Array.isArray(summary.keyConcerns) ? summary.keyConcerns.join('\n• ') : summary.keyConcerns || 'Not provided'}</p></div><div><b className="text-sm">Suggestions</b><p className="mt-1 whitespace-pre-wrap text-sm">{Array.isArray(summary.suggestions) ? summary.suggestions.join('\n• ') : summary.suggestions || 'Not provided'}</p></div></div>}</Card>}
    {verified ? <form onSubmit={(e) => { e.preventDefault(); create.mutate(); }} className="rounded-xl border border-civic-line p-4 dark:border-slate-700"><Textarea label="Add to the discussion" maxLength={limit} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Keep it respectful and focused on the idea…" /><div className="mt-2 flex items-center justify-between text-xs text-civic-muted"><span>{body.length}/{limit}</span><Button type="submit" disabled={body.trim().length < 2} loading={create.isPending}><Send size={15} />Post comment</Button></div>{create.error && <p role="alert" className="mt-2 text-sm text-red-700">{message(create.error)}</p>}</form> : <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">{user ? <>Residency verification is required to comment or reply. <a href="/citizen/verification" className="font-semibold underline">Verify your residency</a>.</> : <>Sign in and verify your residency to join the discussion. <a href="/login" className="font-semibold underline">Sign in</a>.</>}</div>}
    {query.isLoading ? <div className="space-y-3"><Skeleton lines={4} /><Skeleton lines={4} /></div> : query.isError ? <EmptyState title="Comments could not load" description={message(query.error)} action={<Button onClick={() => query.refetch()}>Try again</Button>} /> : !query.data.items.length ? <EmptyState title="Start the conversation" description="There are no comments yet. Share a thoughtful question or suggestion." /> : <div className="space-y-3">{query.data.items.map((comment) => <CommentCard key={comment._id} comment={comment} user={user} onChanged={() => qc.invalidateQueries({ queryKey: ['comments', proposalId] })} onReport={setReporting} />)}</div>}
    {totalPages > 1 && <div className="flex items-center justify-center gap-3"><Button variant="secondary" disabled={page <= 1 || query.isFetching} onClick={() => setPage((x) => x - 1)}>Previous</Button><span className="text-sm">Page {page} of {totalPages}</span><Button variant="secondary" disabled={page >= totalPages || query.isFetching} onClick={() => setPage((x) => x + 1)}>Next</Button></div>}
    <Modal open={Boolean(reporting)} onClose={() => { setReporting(null); setReportError(''); }} title="Report this comment"><p className="text-sm text-civic-muted dark:text-slate-300">Tell moderators why this comment should be reviewed.</p><div className="mt-4"><Textarea label="Reason" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Please describe the concern" /></div>{reportError && <p role="alert" className="mt-2 text-sm text-red-700">{reportError}</p>}<div className="mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={() => setReporting(null)}><X size={15} />Cancel</Button><Button disabled={!reason.trim()} loading={report.isPending} onClick={() => report.mutate()}>Send report</Button></div></Modal>
  </section>;
}
