'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Award, Check, Copy, ExternalLink, Info, KeyRound, Loader2, Shield, UserPlus } from 'lucide-react';
import {
  generatePasswordResetLinkAction,
  inviteMemberAction,
  revokeInvitationAction,
  setMemberTeamAssignmentAction,
  updateMemberRoleStatusAction,
  updateProfileAction,
  updateWorkspaceSettingsAction,
} from '@/app/actions/settings';
import { ROLE_LABELS, THREE_D_CREDITS, WEEKDAYS } from '@/lib/constants';
import { formatZonedDateTime } from '@/lib/timezone';
import { LiquidGlass } from '@/components/ui/liquid-glass';
import {
  Badge,
  Button,
  Eyebrow,
  Input,
  Label,
  PageHeader,
  Select,
} from '@/components/ui/primitives';
import type {
  AuditLogRow,
  AuthenticatedMemberContext,
  InvitationRow,
  MemberStatus,
  MemberSummary,
  QualityTierPref,
  TeamRow,
  WorkspaceRole,
  WorkspaceSettingsRow,
} from '@/types/database';

export function SettingsClient({
  ctx,
  settings,
  members,
  teams,
  teamAssignments,
  invitations,
  auditLogs,
  emailDeliveryConfigured = false,
}: {
  ctx: AuthenticatedMemberContext;
  settings: WorkspaceSettingsRow | null;
  members: MemberSummary[];
  teams: TeamRow[];
  teamAssignments: { team_id: string; member_id: string; is_head: boolean }[];
  invitations: InvitationRow[];
  auditLogs: AuditLogRow[];
  emailDeliveryConfigured?: boolean;
}) {
  const router = useRouter();
  const isOwner = ctx.role === 'owner';
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const [inviteUrlPreview, setInviteUrlPreview] = useState<string | null>(null);
  const [recoveryUrlPreview, setRecoveryUrlPreview] = useState<{ name: string; url: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setFeedback({ kind: 'err', msg: 'Could not copy automatically. Select and copy the link manually.' });
    }
  };

  // Profile prefs
  const [fullName, setFullName] = useState(ctx.profile.full_name);
  const [displayName, setDisplayName] = useState(ctx.profile.display_name ?? '');
  const [title, setTitle] = useState(ctx.profile.title ?? '');
  const [emailNotifications, setEmailNotifications] = useState(ctx.profile.email_notifications);
  const [qualityTierPref, setQualityTierPref] = useState<QualityTierPref>(ctx.profile.quality_tier_pref);

  // Workspace settings (Owner)
  const [wsName, setWsName] = useState(settings?.workspace_name ?? 'VEYRA Workspace');
  const [tz, setTz] = useState(settings?.timezone ?? 'Asia/Kolkata');
  const [dueDay, setDueDay] = useState(settings?.weekly_update_due_day ?? 5);
  const [dueHour, setDueHour] = useState(settings?.weekly_update_due_hour ?? 18);
  const [dueMin, setDueMin] = useState(settings?.weekly_update_due_minute ?? 0);
  const [allowEditAfterSubmit, setAllowEditAfterSubmit] = useState(settings?.allow_edit_after_submit ?? true);
  const [inviteExpiryHours, setInviteExpiryHours] = useState(settings?.invite_expiry_hours ?? 72);
  const [emailRemindersEnabled, setEmailRemindersEnabled] = useState(settings?.email_reminders_enabled ?? true);

  // Invite form (Owner)
  const [invEmail, setInvEmail] = useState('');
  const [invRole, setInvRole] = useState<WorkspaceRole>('member');
  const [invTeamId, setInvTeamId] = useState(teams[0]?.id ?? '');
  const [invIsHead, setInvIsHead] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await updateProfileAction({
        fullName,
        displayName: displayName || null,
        title: title || null,
        emailNotifications,
        qualityTierPref,
      });
      setFeedback(
        res.ok ? { kind: 'ok', msg: 'Profile preferences saved.' } : { kind: 'err', msg: res.error ?? 'Save failed.' }
      );
      router.refresh();
    });
  };

  const handleSaveWorkspace = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await updateWorkspaceSettingsAction({
        workspaceName: wsName,
        timezone: tz,
        weekStartDay: settings?.week_start_day ?? 1,
        weeklyUpdateDueDay: dueDay,
        weeklyUpdateDueHour: dueHour,
        weeklyUpdateDueMinute: dueMin,
        allowEditAfterSubmit,
        inviteExpiryHours,
        emailRemindersEnabled,
      });
      setFeedback(
        res.ok ? { kind: 'ok', msg: 'Workspace settings saved.' } : { kind: 'err', msg: res.error ?? 'Save failed.' }
      );
      router.refresh();
    });
  };

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setInviteUrlPreview(null);
    startTransition(async () => {
      const res = await inviteMemberAction({
        email: invEmail,
        role: invRole,
        initialTeamIds: invTeamId ? [invTeamId] : [],
        initialHeadTeamIds: invTeamId && invIsHead ? [invTeamId] : [],
      });
      if (!res.ok) {
        setFeedback({ kind: 'err', msg: res.error ?? 'Invitation failed.' });
        return;
      }
      setInvEmail('');
      setInvIsHead(false);
      if (res.data?.inviteUrl) {
        setInviteUrlPreview(res.data.inviteUrl);
      }
      setFeedback({
        kind: 'ok',
        msg: `Invitation created (email status: ${res.data?.emailStatus ?? 'unknown'}).`,
      });
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration & Preferences"
        title="Settings"
        description="Manage your profile, 3D visual quality, and (for Workspace Owners) members, invitations, policies, and audit logs."
      />

      {feedback ? (
        <div
          role={feedback.kind === 'err' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-2.5 text-xs ${
            feedback.kind === 'err'
              ? 'border-[#8E2723]/25 bg-[#FCE8E6] text-[#8E2723]'
              : 'border-[#165E44]/25 bg-[#E1F2EB] text-[#165E44]'
          }`}
        >
          {feedback.msg}
        </div>
      ) : null}

      {/* Profile & 3D Quality Preferences */}
      <LiquidGlass preset="vessel" className="rounded-[22px] border border-[#0B1D27]/8 p-5 sm:p-6">
        <Eyebrow>Personal</Eyebrow>
        <h2 className="mt-1 text-lg font-semibold text-[#0B1D27]">Profile & Visual Preferences</h2>
        <form onSubmit={handleSaveProfile} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="pr-name">Full Name</Label>
            <Input id="pr-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="pr-disp">Display Name</Label>
            <Input id="pr-disp" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="pr-title">Role Title</Label>
            <Input id="pr-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Optional" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="pr-3d">3D Visual Quality</Label>
            <Select id="pr-3d" value={qualityTierPref} onChange={(e) => setQualityTierPref(e.target.value as QualityTierPref)}>
              <option value="auto">Auto (adaptive by device)</option>
              <option value="high">High (physical transmission glass)</option>
              <option value="reduced">Reduced (lightweight reflections)</option>
              <option value="off">Off (static SVG fallback only)</option>
            </Select>
          </div>
          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-sm text-[#475A63] cursor-pointer">
              <input
                type="checkbox"
                checked={emailNotifications}
                onChange={(e) => setEmailNotifications(e.target.checked)}
                className="h-4 w-4 accent-[#C9A96B]"
              />
              Receive email notifications & reminders
            </label>
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save profile
            </Button>
          </div>
        </form>
      </LiquidGlass>

      {/* Owner-Only Administration */}
      {isOwner ? (
        <>
          {/* Invitations */}
          <LiquidGlass preset="vessel" className="rounded-[22px] border border-[#C9A96B]/22 p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#7A5C27]" />
              <h2 className="text-lg font-semibold text-[#0B1D27]">Invite Team Member</h2>
            </div>
            {!emailDeliveryConfigured ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#C9A96B]/40 bg-[#FAF0D7] p-3 text-xs text-[#7A520B]">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  <strong>Manual invitation mode active:</strong> Outbound email delivery is disabled.
                  Creating an invitation generates a short-lived, single-use link shown once below so you can share it directly via a trusted channel.
                </p>
              </div>
            ) : null}
            <form onSubmit={handleInvite} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Input type="email" required placeholder="member@domain.com" value={invEmail} onChange={(e) => setInvEmail(e.target.value)} />
              <Select value={invRole} onChange={(e) => setInvRole(e.target.value as WorkspaceRole)}>
                <option value="member">Team Member</option>
                <option value="team_head">Team Head</option>
                <option value="owner">Workspace Owner</option>
              </Select>
              <Select value={invTeamId} onChange={(e) => setInvTeamId(e.target.value)}>
                <option value="">No initial team</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </Select>
              <Button type="submit" disabled={isPending}>Send invite</Button>
              <label className="inline-flex items-center gap-2 text-xs text-[#475A63] sm:col-span-2 lg:col-span-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={invIsHead}
                  onChange={(e) => setInvIsHead(e.target.checked)}
                  className="h-4 w-4 accent-[#C9A96B]"
                />
                Designate as Team Head of selected team
              </label>
            </form>

            {inviteUrlPreview ? (
              <div className="space-y-2 rounded-xl border border-[#C9A96B]/45 bg-[#FAF0D7] p-3.5 text-xs text-[#7A520B]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong>Private one-time invitation link (shown once — share securely):</strong>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => void copyText('invite', inviteUrlPreview)}
                  >
                    {copiedKey === 'invite' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedKey === 'invite' ? 'Copied' : 'Copy link'}
                  </Button>
                </div>
                <p className="break-all font-mono text-[11px] text-[#0B1D27]">{inviteUrlPreview}</p>
              </div>
            ) : null}

            {invitations.length > 0 ? (
              <div className="divide-y divide-[#0B1D27]/7 pt-2">
                {invitations.map((inv) => (
                  <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                    <div>
                      <span className="font-medium text-[#0B1D27]">{inv.email}</span>{' '}
                      <span className="text-[#54666E]">({ROLE_LABELS[inv.role]})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {inv.accepted_at ? (
                        <Badge tone="success">Accepted</Badge>
                      ) : inv.revoked_at ? (
                        <Badge tone="overdue">Revoked</Badge>
                      ) : (
                        <>
                          <Badge tone="warning">Pending</Badge>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (!window.confirm(`Revoke the invitation for ${inv.email}?`)) return;
                              startTransition(async () => {
                                await revokeInvitationAction(inv.id);
                                router.refresh();
                              });
                            }}
                          >
                            Revoke
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </LiquidGlass>

          {/* Member Roster & Team Assignments */}
          <LiquidGlass preset="vessel" className="rounded-[22px] border border-[#0B1D27]/8 p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#7A5C27]" />
              <h2 className="text-lg font-semibold text-[#0B1D27]">Members & Team Assignments</h2>
            </div>
            {recoveryUrlPreview ? (
              <div className="space-y-2 rounded-xl border border-[#143542]/25 bg-[#DCEBE7] p-3.5 text-xs text-[#143542]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong>One-time password recovery link for {recoveryUrlPreview.name}:</strong>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => void copyText('recovery', recoveryUrlPreview.url)}
                    >
                      {copiedKey === 'recovery' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedKey === 'recovery' ? 'Copied' : 'Copy link'}
                    </Button>
                    <button
                      type="button"
                      onClick={() => setRecoveryUrlPreview(null)}
                      className="text-[#475A63] hover:text-[#0B1D27] cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
                <p className="break-all font-mono text-[11px] text-[#0B1D27]">{recoveryUrlPreview.url}</p>
              </div>
            ) : null}
            <div className="space-y-3">
              {members.map((m) => (
                <div key={m.memberId} className="rounded-xl border border-[#0B1D27]/8 bg-[#EAE3D3]/45 p-4 space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-[#0B1D27]">{m.fullName}</p>
                      <p className="text-xs text-[#54666E]">{m.email}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Select
                        aria-label={`Role for ${m.fullName}`}
                        value={m.role}
                        onChange={(e) =>
                          startTransition(async () => {
                            const r = await updateMemberRoleStatusAction({
                              memberId: m.memberId,
                              role: e.target.value as WorkspaceRole,
                              status: m.status,
                            });
                            if (!r.ok) setFeedback({ kind: 'err', msg: r.error ?? 'Update failed.' });
                            router.refresh();
                          })
                        }
                        className="min-h-[36px] w-[155px] text-xs"
                      >
                        <option value="owner">Workspace Owner</option>
                        <option value="team_head">Team Head</option>
                        <option value="member">Team Member</option>
                      </Select>
                      <Select
                        aria-label={`Status for ${m.fullName}`}
                        value={m.status}
                        onChange={(e) => {
                          const nextStatus = e.target.value as MemberStatus;
                          if (
                            nextStatus !== 'active' &&
                            !window.confirm(`Change ${m.fullName}'s access to "${nextStatus}"? They will immediately lose workspace access.`)
                          ) {
                            return;
                          }
                          startTransition(async () => {
                            const r = await updateMemberRoleStatusAction({
                              memberId: m.memberId,
                              role: m.role,
                              status: nextStatus,
                            });
                            if (!r.ok) setFeedback({ kind: 'err', msg: r.error ?? 'Update failed.' });
                            router.refresh();
                          });
                        }}
                        className="min-h-[36px] w-[125px] text-xs"
                      >
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                        <option value="removed">Removed</option>
                      </Select>
                      {m.status === 'active' ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          title={`Generate one-time recovery link for ${m.fullName}`}
                          onClick={() =>
                            startTransition(async () => {
                              const r = await generatePasswordResetLinkAction(m.memberId);
                              if (!r.ok || !r.data) {
                                setFeedback({ kind: 'err', msg: r.error ?? 'Could not generate recovery link.' });
                                return;
                              }
                              setRecoveryUrlPreview({ name: m.fullName, url: r.data.resetUrl });
                            })
                          }
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Reset link
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {teams.map((t) => {
                      const row = teamAssignments.find(
                        (ta) => ta.team_id === t.id && ta.member_id === m.memberId
                      );
                      const assigned = Boolean(row);
                      const isHead = Boolean(row?.is_head);
                      return (
                        <div key={t.id} className="inline-flex items-center gap-1 rounded-full border border-[#0B1D27]/12 bg-[#FCF9F2] px-2.5 py-1 text-[11px]">
                          <button
                            type="button"
                            onClick={() =>
                              startTransition(async () => {
                                await setMemberTeamAssignmentAction({
                                  teamId: t.id,
                                  memberId: m.memberId,
                                  assigned: !assigned,
                                  isHead: false,
                                });
                                router.refresh();
                              })
                            }
                            className={`cursor-pointer ${assigned ? 'text-[#143542] font-semibold' : 'text-[#54666E]'}`}
                          >
                            {assigned ? '✓ ' : '+ '}
                            {t.name}
                          </button>
                          {assigned ? (
                            <button
                              type="button"
                              onClick={() =>
                                startTransition(async () => {
                                  await setMemberTeamAssignmentAction({
                                    teamId: t.id,
                                    memberId: m.memberId,
                                    assigned: true,
                                    isHead: !isHead,
                                  });
                                  router.refresh();
                                })
                              }
                              className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-medium cursor-pointer ${
                                isHead ? 'bg-[#143542] text-[#F4EFE3] font-semibold' : 'bg-[#EAE3D3] text-[#475A63] hover:bg-[#DCEBE7]'
                              }`}
                            >
                              {isHead ? 'Head' : 'Set Head'}
                            </button>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </LiquidGlass>

          {/* Workspace Policy Settings */}
          <LiquidGlass preset="vessel" className="rounded-[22px] border border-[#0B1D27]/8 p-5 sm:p-6">
            <Eyebrow>Owner Policy</Eyebrow>
            <h2 className="mt-1 text-lg font-semibold text-[#0B1D27]">Workspace Configuration</h2>
            <form onSubmit={handleSaveWorkspace} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="ws-name">Workspace Name</Label>
                <Input id="ws-name" value={wsName} onChange={(e) => setWsName(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ws-tz">Timezone</Label>
                <Select id="ws-tz" value={tz} onChange={(e) => setTz(e.target.value)}>
                  {[
                    'Asia/Kolkata',
                    'UTC',
                    'Asia/Dubai',
                    'Asia/Singapore',
                    'Europe/London',
                    'Europe/Berlin',
                    'America/New_York',
                    'America/Los_Angeles',
                  ].map((z) => (
                    <option key={z} value={z}>{z}</option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="ws-exp">Invite Expiry (hours)</Label>
                <Input id="ws-exp" type="number" min={1} max={336} value={inviteExpiryHours} onChange={(e) => setInviteExpiryHours(Number(e.target.value))} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="ws-dd">Weekly Update Day</Label>
                <Select id="ws-dd" value={dueDay} onChange={(e) => setDueDay(Number(e.target.value))}>
                  {WEEKDAYS.map((d) => (
                    <option key={d.value} value={d.value}>{d.label}</option>
                  ))}
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="ws-hh">Hour (0–23)</Label>
                  <Input id="ws-hh" type="number" min={0} max={23} value={dueHour} onChange={(e) => setDueHour(Number(e.target.value))} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ws-mm">Minute</Label>
                  <Input id="ws-mm" type="number" min={0} max={59} value={dueMin} onChange={(e) => setDueMin(Number(e.target.value))} />
                </div>
              </div>
              <div className="flex flex-col justify-end gap-2 text-xs text-[#475A63]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={allowEditAfterSubmit} onChange={(e) => setAllowEditAfterSubmit(e.target.checked)} className="h-4 w-4 accent-[#C9A96B]" />
                  Allow editing updates after submit
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={emailRemindersEnabled} onChange={(e) => setEmailRemindersEnabled(e.target.checked)} className="h-4 w-4 accent-[#C9A96B]" />
                  Enable scheduled email reminders
                </label>
              </div>
              <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
                <Button type="submit" size="sm" disabled={isPending}>Save workspace settings</Button>
              </div>
            </form>
          </LiquidGlass>

          {/* Audit Logs */}
          <LiquidGlass preset="vessel" className="rounded-[22px] border border-[#0B1D27]/8 p-5 sm:p-6 space-y-3">
            <Eyebrow>Security</Eyebrow>
            <h2 className="text-lg font-semibold text-[#0B1D27]">Recent Audit Logs</h2>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-[#54666E]">No privileged events recorded yet.</p>
            ) : (
              <div className="divide-y divide-[#0B1D27]/7 text-xs">
                {auditLogs.map((log) => (
                  <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="text-[#0B1D27]">
                      <strong className="text-[#7A5C27]">{log.action}</strong> on{' '}
                      <span className="font-mono text-[#54666E]">{log.target_table}</span>
                    </span>
                    <span className="text-[11px] text-[#54666E] tabular-nums">
                      {formatZonedDateTime(log.created_at, ctx.timezone)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </LiquidGlass>
        </>
      ) : null}

      {/* 3D Asset Credits & Licences */}
      <LiquidGlass preset="vessel" className="rounded-[22px] border border-[#0B1D27]/8 p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-[#7A5C27]" />
          <h2 className="text-lg font-semibold text-[#0B1D27]">Credits & Licences</h2>
        </div>
        <div className="divide-y divide-[#0B1D27]/7 text-xs">
          {THREE_D_CREDITS.map((c) => (
            <div key={c.title} className="py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#0B1D27]">{c.title}</span>
                <Badge tone="gold">{c.licence}</Badge>
              </div>
              <p className="mt-0.5 text-[#475A63]">{c.creator}</p>
              <p className="mt-1 text-[#54666E]">
                {c.note}{' '}
                {c.sourceUrl ? (
                  <a href={c.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-[#7A5C27] underline">
                    Source <ExternalLink className="h-3 w-3" />
                  </a>
                ) : null}
              </p>
            </div>
          ))}
        </div>
      </LiquidGlass>
    </div>
  );
}
