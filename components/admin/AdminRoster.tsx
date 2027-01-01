'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp, Loader2 } from 'lucide-react';

import {
  assignSystemRoleAction,
  assignTagMembershipAction,
  revokeSystemRoleAction,
  revokeTagMembershipAction,
  setProfileStateAction,
} from '@/app/actions/admin';
import {
  linkGuardianAction,
  revokeGuardianLinkAction,
} from '@/app/actions/guardians';
import type { AdminTag, AdminUser } from '@/lib/content/admin';
import type { GuardianLink } from '@/lib/content/guardians';
import { attempt } from '@/lib/attempt';

interface AdminRosterProps {
  users: readonly AdminUser[];
  tags: readonly AdminTag[];
  guardianLinks: readonly GuardianLink[];
}

/** People read these, the database keeps the short names. */
const ROLE_LABEL = {
  institution_admin: 'Administrator',
  teacher: 'Teacher',
  student: 'Student',
  member: 'Member',
  manager: 'Manager',
} as const;

const SYSTEM_ROLES = ['institution_admin', 'teacher', 'student'] as const;
const MEMBERSHIP_ROLES = ['member', 'teacher', 'manager'] as const;

const fieldClass =
  'rounded-lg border border-slate-200 px-2 py-1.5 text-[12.5px] text-slate-800 outline-none focus:border-brand-400';

function ManageUserPanel({
  user,
  tags,
  guardianLinks,
}: {
  user: AdminUser;
  tags: readonly AdminTag[];
  guardianLinks: readonly GuardianLink[];
}) {
  const [role, setRole] = useState<(typeof SYSTEM_ROLES)[number]>('teacher');
  const [roleReason, setRoleReason] = useState('');
  const [tagId, setTagId] = useState(tags[0]?.id ?? '');
  const [membershipRole, setMembershipRole] =
    useState<(typeof MEMBERSHIP_ROLES)[number]>('member');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [guardianReason, setGuardianReason] = useState('');
  const [busy, setBusy] = useState<
    'role' | 'tag' | 'state' | 'guardian' | string | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleAssignRole() {
    if (!roleReason.trim()) {
      setError('A reason is required to assign a role.');
      return;
    }
    setBusy('role');
    setError(null);
    setMessage(null);
    const result = await attempt(
      assignSystemRoleAction({
        profileId: user.id,
        role,
        reason: roleReason.trim(),
      }),
    );
    setBusy(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setRoleReason('');
    setMessage(`Granted ${ROLE_LABEL[role]}.`);
  }

  async function handleAssignTag() {
    if (!tagId) {
      setError('Choose a tag first.');
      return;
    }
    setBusy('tag');
    setError(null);
    setMessage(null);
    const result = await attempt(
      assignTagMembershipAction({
        profileId: user.id,
        tagId,
        role: membershipRole,
      }),
    );
    setBusy(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setMessage('Tag membership added.');
  }

  async function handleToggleState() {
    const nextState = user.state === 'active' ? 'disabled' : 'active';
    const reason = window.prompt(
      nextState === 'disabled'
        ? 'Reason for disabling this account:'
        : 'Reason for re-enabling this account:',
    );
    if (!reason || !reason.trim()) return;
    setBusy('state');
    setError(null);
    setMessage(null);
    const result = await attempt(
      setProfileStateAction({
        profileId: user.id,
        state: nextState,
        reason: reason.trim(),
      }),
    );
    setBusy(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setMessage(
      nextState === 'disabled' ? 'Account disabled.' : 'Account re-enabled.',
    );
  }

  async function handleRevokeRole(currentRole: (typeof SYSTEM_ROLES)[number]) {
    const reason = window.prompt(
      `Reason for revoking ${ROLE_LABEL[currentRole]}:`,
    );
    if (!reason?.trim()) return;
    const key = `role:${currentRole}`;
    setBusy(key);
    setError(null);
    setMessage(null);
    const result = await attempt(
      revokeSystemRoleAction({
        profileId: user.id,
        role: currentRole,
        reason: reason.trim(),
      }),
    );
    setBusy(null);
    if (!result.ok) return setError(result.message);
    setMessage(`Revoked ${ROLE_LABEL[currentRole]}.`);
  }

  async function handleRevokeMembership(
    membership: AdminUser['tagMemberships'][number],
  ) {
    const reason = window.prompt(
      `Reason for removing ${membership.tagName} · ${ROLE_LABEL[membership.role]}:`,
    );
    if (!reason?.trim()) return;
    const key = `tag:${membership.tagId}:${membership.role}`;
    setBusy(key);
    setError(null);
    setMessage(null);
    const result = await attempt(
      revokeTagMembershipAction({
        profileId: user.id,
        tagId: membership.tagId,
        role: membership.role,
        reason: reason.trim(),
      }),
    );
    setBusy(null);
    if (!result.ok) return setError(result.message);
    setMessage(
      `Removed ${membership.tagName} · ${ROLE_LABEL[membership.role]}.`,
    );
  }

  async function handleLinkGuardian() {
    if (!guardianEmail.trim() || !guardianReason.trim()) {
      setError('A guardian email and reason are both required.');
      return;
    }
    setBusy('guardian');
    setError(null);
    setMessage(null);
    const result = await attempt(
      linkGuardianAction({
        pupilId: user.id,
        guardianEmail: guardianEmail.trim(),
        reason: guardianReason.trim(),
      }),
    );
    setBusy(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setGuardianEmail('');
    setGuardianReason('');
    setMessage('Guardian linked.');
  }

  async function handleRevokeGuardian(linkId: string, guardian: string) {
    if (
      !window.confirm(
        `Stop ${guardian} from seeing the work and marks of ${user.email}?`,
      )
    )
      return;
    setBusy(linkId);
    setError(null);
    setMessage(null);
    const result = await attempt(revokeGuardianLinkAction({ linkId }));
    setBusy(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setMessage('Guardian link revoked.');
  }

  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/60 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11.5px] font-semibold text-slate-500">
          Grant role
        </span>
        <select
          aria-label="Role to grant"
          value={role}
          onChange={(e) =>
            setRole(e.target.value as (typeof SYSTEM_ROLES)[number])
          }
          className={fieldClass}
        >
          {SYSTEM_ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </select>
        <input
          aria-label="Reason for role change"
          value={roleReason}
          onChange={(e) => setRoleReason(e.target.value)}
          placeholder="Reason (required)"
          className={`${fieldClass} min-w-[140px] flex-1`}
        />
        <button
          type="button"
          onClick={handleAssignRole}
          disabled={busy !== null}
          className="bg-brand-600 hover:bg-brand-700 flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold text-white disabled:opacity-60"
        >
          {busy === 'role' && <Loader2 size={12} className="animate-spin" />}
          Grant
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11.5px] font-semibold text-slate-500">
          Add tag
        </span>
        <select
          aria-label="Tag to add"
          value={tagId}
          onChange={(e) => setTagId(e.target.value)}
          className={fieldClass}
        >
          {tags.map((tag) => (
            <option key={tag.id} value={tag.id}>
              {tag.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Membership role"
          value={membershipRole}
          onChange={(e) =>
            setMembershipRole(
              e.target.value as (typeof MEMBERSHIP_ROLES)[number],
            )
          }
          className={fieldClass}
        >
          {MEMBERSHIP_ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={handleAssignTag}
          disabled={busy !== null || tags.length === 0}
          className="bg-brand-600 hover:bg-brand-700 flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold text-white disabled:opacity-60"
        >
          {busy === 'tag' && <Loader2 size={12} className="animate-spin" />}
          Add
        </button>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleToggleState}
          disabled={busy !== null}
          className={`flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[12px] font-semibold disabled:opacity-60 ${
            user.state === 'active'
              ? 'border-red-200 text-red-600 hover:bg-red-50'
              : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
          }`}
        >
          {busy === 'state' && <Loader2 size={12} className="animate-spin" />}
          {user.state === 'active' ? 'Disable account' : 'Re-enable account'}
        </button>
      </div>

      <div className="flex flex-col gap-2 border-t border-slate-200 pt-3">
        <span className="text-[11.5px] font-semibold text-slate-500">
          Current access
        </span>
        <div className="flex flex-wrap gap-1.5">
          {user.systemRoles.map((currentRole, index) => {
            const key = `role:${currentRole}`;
            return (
              <button
                key={`${key}:${index}`}
                type="button"
                onClick={() => handleRevokeRole(currentRole)}
                disabled={busy !== null}
                className="rounded-md border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
              >
                {busy === key && (
                  <Loader2 size={11} className="mr-1 inline animate-spin" />
                )}
                Revoke {ROLE_LABEL[currentRole]}
              </button>
            );
          })}
          {user.tagMemberships.map((membership, index) => {
            const key = `tag:${membership.tagId}:${membership.role}`;
            return (
              <button
                key={`${key}:${index}`}
                type="button"
                onClick={() => handleRevokeMembership(membership)}
                disabled={busy !== null}
                className="rounded-md border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
              >
                {busy === key && (
                  <Loader2 size={11} className="mr-1 inline animate-spin" />
                )}
                Remove {membership.tagName} · {ROLE_LABEL[membership.role]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-slate-200 pt-3">
        <span className="text-[11.5px] font-semibold text-slate-500">
          Guardians
        </span>
        {guardianLinks.map((link) => (
          <div
            key={link.id}
            className="flex items-center gap-2 text-[12px] text-slate-600"
          >
            <span className="flex-1 truncate">
              {link.guardianEmail}
              {link.revokedAt
                ? ' (revoked)'
                : link.activatedAt
                  ? ' (active)'
                  : ' (pending sign-in)'}
            </span>
            {!link.revokedAt && (
              <button
                type="button"
                onClick={() =>
                  handleRevokeGuardian(link.id, link.guardianEmail)
                }
                disabled={busy !== null}
                className="rounded-md border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
              >
                {busy === link.id && (
                  <Loader2 size={11} className="mr-1 inline animate-spin" />
                )}
                Revoke
              </button>
            )}
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-2">
          <input
            aria-label="Guardian email address"
            value={guardianEmail}
            onChange={(e) => setGuardianEmail(e.target.value)}
            placeholder="guardian@example.com"
            className={`${fieldClass} min-w-[160px] flex-1`}
          />
          <input
            aria-label="Reason for linking this guardian"
            value={guardianReason}
            onChange={(e) => setGuardianReason(e.target.value)}
            placeholder="Reason (required)"
            className={`${fieldClass} min-w-[140px] flex-1`}
          />
          <button
            type="button"
            onClick={handleLinkGuardian}
            disabled={busy !== null}
            className="bg-brand-600 hover:bg-brand-700 flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold text-white disabled:opacity-60"
          >
            {busy === 'guardian' && (
              <Loader2 size={12} className="animate-spin" />
            )}
            Link
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-[12px] text-red-600">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-[12px] text-emerald-700">
          {message}
        </p>
      )}
    </div>
  );
}

function UserRow({
  user,
  tags,
  guardianLinks,
}: {
  user: AdminUser;
  tags: readonly AdminTag[];
  guardianLinks: readonly GuardianLink[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-slate-100 last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-slate-50"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-semibold text-slate-900">
            {user.email}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${
                user.state === 'active'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-red-50 text-red-600'
              }`}
            >
              {user.state}
            </span>
            {user.systemRoles.map((role, index) => (
              <span
                key={`${role}:${index}`}
                className="rounded-md bg-[#eef2fa] px-2 py-0.5 text-[10.5px] font-bold text-[#254889]"
              >
                {ROLE_LABEL[role]}
              </span>
            ))}
            {user.tagMemberships.map((m, index) => (
              <span
                key={`${m.tagId}:${m.role}:${index}`}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10.5px] font-bold text-slate-500"
              >
                {m.tagName} · {ROLE_LABEL[m.role]}
              </span>
            ))}
          </div>
        </div>
        {open ? (
          <ChevronUp
            size={16}
            strokeWidth={2.2}
            className="flex-shrink-0 text-slate-400"
          />
        ) : (
          <ChevronDown
            size={16}
            strokeWidth={2.2}
            className="flex-shrink-0 text-slate-400"
          />
        )}
      </button>
      {open && (
        <ManageUserPanel
          user={user}
          tags={tags}
          guardianLinks={guardianLinks}
        />
      )}
    </div>
  );
}

/** Rows drawn at once. A whole school in one list makes the page slow to use. */
const SHOWN = 100;

export function AdminRoster({ users, tags, guardianLinks }: AdminRosterProps) {
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const needle = query.trim().toLowerCase();
  const found = users.filter(
    (user) =>
      (role === '' ||
        (role === 'disabled'
          ? user.state !== 'active'
          : user.systemRoles.some((held) => held === role))) &&
      [user.email, ...user.tagMemberships.map((tag) => tag.tagName)].some(
        (text) => text.toLowerCase().includes(needle),
      ),
  );
  const shown = found.slice(0, SHOWN);

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        <input
          type="search"
          aria-label="Search the roster"
          placeholder="Search by email or tag"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className={`${fieldClass} min-w-[200px] flex-1 bg-white`}
        />
        <select
          aria-label="Show accounts"
          value={role}
          onChange={(event) => setRole(event.target.value)}
          className={`${fieldClass} bg-white`}
        >
          <option value="">Everyone</option>
          {SYSTEM_ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
          <option value="disabled">Disabled accounts</option>
        </select>
      </div>
      <p role="status" className="mb-3 text-[12.5px] text-slate-600">
        {found.length > SHOWN
          ? `Showing the first ${SHOWN} of ${found.length}. Search to find the others.`
          : `${found.length} of ${users.length} accounts`}
      </p>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {shown.map((user) => (
          <UserRow
            key={user.id}
            user={user}
            tags={tags}
            guardianLinks={guardianLinks.filter(
              (link) => link.pupilId === user.id,
            )}
          />
        ))}
      </div>
    </>
  );
}
