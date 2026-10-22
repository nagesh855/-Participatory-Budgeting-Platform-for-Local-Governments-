import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Fingerprint, ShieldCheck } from 'lucide-react';
import axiosClient from '@/api/axiosClient.js';
import { Button, Card, EmptyState, Skeleton } from '@/components/ui/index.jsx';

const unwrap = (r) => r?.data?.data;
const fields = [
  ['webauthn', 'WebAuthn device biometric', 'Uses a device passkey. Raw biometrics remain on the resident’s device.'],
  ['faceCheck', 'Face check', 'Requires a configured platform face service and client quality checks.'],
  ['aadhaar', 'Aadhaar / Virtual ID', 'Requires an authorised UIDAI provider configuration.'],
  ['otpFallback', 'OTP fallback', 'Keeps an alternate verification path available to residents.']
];

export default function IdentityMethodSettingsPage() {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ['admin-cycle-identity-settings'], queryFn: async () => unwrap(await axiosClient.get('/budget-cycles?limit=100')) || [] });
  const save = useMutation({ mutationFn: ({ cycle, method, enabled }) => {
    const votingConfig = cycle.votingConfig || {};
    return axiosClient.patch(`/admin/budget-cycles/${cycle._id}`, { votingConfig: { ...votingConfig, identityMethods: { webauthn: false, faceCheck: false, aadhaar: false, otpFallback: true, ...(votingConfig.identityMethods || {}), [method]: enabled } } });
  }, onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-cycle-identity-settings'] }) });
  if (query.isLoading) return <div className="space-y-4"><Skeleton lines={4} /><Skeleton lines={4} /></div>;
  if (query.isError) return <EmptyState title="Cycle settings couldn’t load" description={query.error?.response?.data?.message || query.error?.message} action={<Button onClick={() => query.refetch()}>Try again</Button>} />;
  if (!query.data.length) return <EmptyState title="No budget cycles yet" description="Identity options can be configured for each cycle after it is created." />;
  return <section className="space-y-5"><div className="flex items-center gap-3"><ShieldCheck size={25} className="text-civic-teal" /><div><h2 className="text-xl font-bold text-civic-ink dark:text-white">Voter identity methods</h2><p className="text-sm text-civic-muted dark:text-slate-300">Choose the methods residents can use for each budget cycle. OTP remains the fallback.</p></div></div>{query.data.map((cycle) => { const enabled = cycle.votingConfig?.identityMethods || {}; return <Card key={cycle._id}><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-bold">{cycle.title}</h3><p className="text-sm capitalize text-civic-muted">{cycle.status?.replaceAll('_', ' ')}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold dark:bg-slate-800">{cycle.votingMethod?.replace('_', ' ')}</span></div><div className="mt-4 divide-y divide-civic-line dark:divide-slate-700">{fields.map(([key, label, description]) => <label key={key} className="flex items-start justify-between gap-4 py-4"><span className="flex gap-3"><span className="rounded-lg bg-teal-50 p-2 text-civic-teal dark:bg-teal-950">{key === 'webauthn' ? <Fingerprint size={19} /> : <ShieldCheck size={19} />}</span><span><span className="block text-sm font-semibold">{label}</span><span className="mt-1 block text-xs text-civic-muted">{description}</span></span></span><input aria-label={`${label} for ${cycle.title}`} type="checkbox" checked={enabled[key] ?? (key === 'otpFallback')} disabled={key === 'otpFallback' || save.isPending} onChange={(e) => save.mutate({ cycle, method: key, enabled: e.target.checked })} className="mt-1 size-5 accent-civic-teal" /></label>)}</div>{save.isError && <p role="alert" className="mt-2 text-sm text-red-700">{save.error?.response?.data?.message || save.error?.message}</p>}</Card>; })}</section>;
}
