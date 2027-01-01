// app/[...slug]/page.tsx
//
// Canonical routing engine: pages are addressed by tag-driven hierarchy
// (e.g. /chemistry/organic-chemistry/mechanisms), never by where the user
// clicked from. This resolver always trusts `pages.canonical_url` in the
// database over the request path, and redirects when they disagree.

import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createServerClient } from '@/lib/supabase/server';
import { PageRenderer } from '@/components/page-renderer';
import { createBlockFileDownloads } from '@/lib/files/service';
import { canonicalPathFromSegments } from '@/lib/content/canonical';
import { resolvePage } from '@/lib/content/repository';
import type { Database } from '@/lib/database.types';

interface RouteParams {
  params: Promise<{ slug: string[] }>;
}

/** Looked up once per request, for both the browser tab title and the page. */
const resolve = cache(async (path: string, lastSegment: string) =>
  resolvePage(
    (await createServerClient()) as SupabaseClient<Database>,
    path,
    lastSegment,
  ),
);

export async function generateMetadata({
  params,
}: RouteParams): Promise<Metadata> {
  const { slug } = await params;
  const path = canonicalPathFromSegments(slug);
  const lastSegment = slug.at(-1);
  if (!path || !lastSegment) return {};
  const resolution = await resolve(path, lastSegment);
  return resolution.kind === 'page' ? { title: resolution.page.title } : {};
}

export default async function CanonicalPage({ params }: RouteParams) {
  const { slug } = await params;
  const requestedPath = canonicalPathFromSegments(slug);
  if (!requestedPath) notFound();
  const lastSegment = slug.at(-1);
  if (!lastSegment) notFound();
  const resolution = await resolve(requestedPath, lastSegment);
  const supabase = (await createServerClient()) as SupabaseClient<Database>;
  if (resolution.kind === 'page') {
    const { id, title, content } = resolution.page;
    const [files, { data: userData }] = await Promise.all([
      createBlockFileDownloads(supabase, content),
      supabase.auth.getUser(),
    ]);
    let editHref: string | undefined;
    if (userData.user) {
      const { data: canEdit } = await supabase.rpc('can_edit_page', {
        target_page: id,
      });
      if (canEdit) editHref = `/pages/${id}/edit`;
    }
    return (
      <PageRenderer
        page={{ id, title, content }}
        files={files}
        editHref={editHref}
        signedIn={userData.user !== null}
      />
    );
  }
  if (resolution.kind === 'redirect') redirect(resolution.destination);
  return notFound();
}
