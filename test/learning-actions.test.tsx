import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import AssignmentsView from '@/components/assignments/AssignmentsView';
import QuizzesView from '@/components/quizzes/QuizzesView';
import { CalendarView } from '@/components/calendar/CalendarView';
import { AnnouncementsView } from '@/components/announcements/AnnouncementsView';
import SubmissionsView from '@/components/assignments/SubmissionsView';

const { createFileDownloadAction, releaseSubmissionGradeAction } = vi.hoisted(
  () => ({
    releaseSubmissionGradeAction: vi.fn(),
    createFileDownloadAction: vi.fn(),
  }),
);

vi.mock('@/app/actions/files', () => ({ createFileDownloadAction }));
vi.mock('@/app/actions/assignments', () => ({ releaseSubmissionGradeAction }));

const submission = {
  id: '00000000-0000-4000-8000-000000000010',
  submittedAt: '2026-08-08T12:00:00Z',
  note: null,
  studentEmail: 'student@merchanttaylors.com',
  fileId: '00000000-0000-4000-8000-000000000011',
  grade: 85,
  gradeFeedback: 'Good structure',
  gradeReleasedAt: '2026-08-08T13:00:00Z',
};

const labReport = {
  id: 'a1',
  title: 'Lab report',
  dueAt: null,
  allowResubmission: false,
  tags: [],
  hasSubmitted: false,
  instructions: null,
  lifecycle: 'published' as const,
  availableFrom: null,
  closedAt: null,
};

describe('role-sensitive learning actions', () => {
  it('hides authoring actions from students', () => {
    render(<AssignmentsView assignments={[]} canCreate={false} />);
    expect(
      screen.queryByRole('link', { name: 'New assignment' }),
    ).not.toBeInTheDocument();

    render(<QuizzesView quizzes={[]} canCreate={false} />);
    expect(
      screen.queryByRole('link', { name: 'New quiz' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Question bank' }),
    ).not.toBeInTheDocument();
  });

  it('shows authoring actions to teachers', () => {
    render(<AssignmentsView assignments={[]} canCreate />);
    expect(
      screen.getByRole('link', { name: 'New assignment' }),
    ).toHaveAttribute('href', '/assignments/new');

    render(<QuizzesView quizzes={[]} canCreate />);
    expect(screen.getByRole('link', { name: 'New quiz' })).toHaveAttribute(
      'href',
      '/quizzes/new',
    );
  });

  it('lets a student reach the file picker with the keyboard', async () => {
    const user = userEvent.setup();
    render(<AssignmentsView canCreate={false} assignments={[labReport]} />);
    const picker = screen.getByLabelText('Choose a file');
    // `display: none` (Tailwind's "hidden") would take it out of the tab order.
    expect(picker).not.toHaveClass('hidden');
    screen.getByRole('textbox').focus();
    await user.tab();
    expect(picker).toHaveFocus();
  });

  it('keeps student calendar and announcements read-only', () => {
    render(
      <CalendarView
        items={[]}
        writableTags={[]}
        currentUserId="00000000-0000-4000-8000-000000000001"
        isAdmin={false}
      />,
    );
    expect(screen.queryByText('Create an event')).not.toBeInTheDocument();

    render(
      <AnnouncementsView
        announcements={[]}
        writableTags={[]}
        currentUserId="00000000-0000-4000-8000-000000000001"
        isAdmin={false}
      />,
    );
    expect(screen.queryByText('Post an announcement')).not.toBeInTheDocument();
  });

  it('shows released marks to students without exposing teacher controls', () => {
    const { container } = render(
      <SubmissionsView
        assignment={{
          id: '00000000-0000-4000-8000-000000000012',
          title: 'Lab report',
          dueAt: null,
          canManage: false,
          lifecycle: 'published',
          version: 1,
          availableFrom: null,
          closedAt: null,
          instructions: null,
          submissions: [submission],
        }}
      />,
    );
    const view = within(container);
    expect(view.getByText(/Mark: 85\/100/)).toBeInTheDocument();
    expect(view.queryByLabelText('Grade out of 100')).not.toBeInTheDocument();
    expect(
      view.queryByRole('button', { name: 'Release' }),
    ).not.toBeInTheDocument();
  });

  it('embeds canonical instructions in the student task view', () => {
    render(
      <SubmissionsView
        assignment={{
          id: '00000000-0000-4000-8000-000000000012',
          title: 'Lab report',
          dueAt: null,
          canManage: false,
          lifecycle: 'published',
          version: 1,
          availableFrom: null,
          closedAt: null,
          instructions: {
            id: '00000000-0000-4000-8000-000000000013',
            title: 'Lab instructions',
            canonicalUrl: '/science/lab-instructions',
            content: {
              schemaVersion: 1,
              blocks: [
                {
                  id: '00000000-0000-4000-8000-000000000014',
                  type: 'paragraph',
                  html: 'Record your observations.',
                },
              ],
            },
          },
          submissions: [],
        }}
      />,
    );
    expect(screen.getByText('Record your observations.')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Your submission' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/you don't manage/i)).not.toBeInTheDocument();
  });

  it('keeps save and release as separate teacher actions', () => {
    const { container } = render(
      <SubmissionsView
        assignment={{
          id: '00000000-0000-4000-8000-000000000012',
          title: 'Lab report',
          dueAt: null,
          canManage: true,
          lifecycle: 'published',
          version: 1,
          availableFrom: null,
          closedAt: null,
          instructions: null,
          submissions: [{ ...submission, gradeReleasedAt: null }],
        }}
      />,
    );
    const view = within(container);
    expect(view.getByRole('button', { name: 'Save' })).toBeInTheDocument();
    expect(view.getByRole('button', { name: 'Release' })).toBeEnabled();
  });

  it('lets teachers review submitted PDFs inline', async () => {
    createFileDownloadAction.mockResolvedValueOnce({
      ok: true,
      download: {
        url: 'https://files.example/preview.pdf',
        downloadUrl: 'https://files.example/download.pdf',
        filename: 'lab-report.pdf',
        mediaType: 'application/pdf',
        sizeBytes: 1024,
        expiresInSeconds: 60,
      },
    });
    const user = userEvent.setup();
    render(
      <SubmissionsView
        assignment={{
          id: '00000000-0000-4000-8000-000000000012',
          title: 'Lab report',
          dueAt: null,
          canManage: true,
          lifecycle: 'published',
          version: 1,
          availableFrom: null,
          closedAt: null,
          instructions: null,
          submissions: [submission],
        }}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Review PDF' }));

    expect(
      await screen.findByTitle(
        'PDF submission from student@merchanttaylors.com',
      ),
    ).toHaveAttribute('src', 'https://files.example/preview.pdf');
    expect(
      screen.getByRole('button', { name: 'Close review' }),
    ).toHaveAttribute('aria-expanded', 'true');
  });

  it('opens an inline form for pupil-specific extensions', async () => {
    const user = userEvent.setup();
    render(
      <SubmissionsView
        assignment={{
          id: '00000000-0000-4000-8000-000000000012',
          title: 'Lab report',
          dueAt: null,
          canManage: true,
          lifecycle: 'published',
          version: 1,
          availableFrom: null,
          closedAt: null,
          instructions: null,
          submissions: [],
          roster: [
            {
              studentId: '00000000-0000-4000-8000-000000000015',
              studentEmail: 'student@merchanttaylors.com',
              submissionId: null,
              status: 'not_submitted',
              effectiveDueAt: null,
              withdrawnAt: null,
            },
          ],
        }}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Extend' }));
    expect(screen.getByLabelText('Extended due date')).toBeInTheDocument();
    expect(screen.getByLabelText('Exception reason')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Save extension' }),
    ).toBeDisabled();
  });
});

it('refuses a file the school cannot accept before uploading it', async () => {
  const user = userEvent.setup({ applyAccept: false });
  render(<AssignmentsView canCreate={false} assignments={[labReport]} />);
  await user.upload(
    screen.getByLabelText('Choose a file'),
    new File(['x'], 'essay.docx'),
  );
  expect(screen.getByRole('alert')).toHaveTextContent(
    'essay.docx is not a PDF or MPX file',
  );
  expect(
    screen.queryByRole('button', { name: 'Submit' }),
  ).not.toBeInTheDocument();
  await user.upload(
    screen.getByLabelText('Choose a file'),
    new File(['x'], 'essay.pdf', { type: 'application/pdf' }),
  );
  expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
});

it("sorts a student's work into what to do, what is done and what is closed", () => {
  render(
    <AssignmentsView
      canCreate={false}
      assignments={[
        labReport,
        { ...labReport, id: 'a2', title: 'Essay', hasSubmitted: true },
        {
          ...labReport,
          id: 'a3',
          title: 'Old map',
          dueAt: '2026-01-05T12:00:00Z',
        },
      ]}
    />,
  );
  expect(
    screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent),
  ).toEqual(['To do 1', 'Handed in 1', 'Missed or closed 1']);
  // The server refuses late work, so only the open one offers an upload.
  expect(screen.getAllByLabelText('Choose a file')).toHaveLength(1);
  expect(screen.getByText(/Ask your teacher/)).toBeInTheDocument();
});

it('shows a teacher which assignments are drafts or closed', () => {
  render(
    <AssignmentsView
      canCreate
      assignments={[
        { ...labReport, lifecycle: 'draft' },
        { ...labReport, id: 'a2', closedAt: '2026-12-01T12:00:00Z' },
      ]}
    />,
  );
  expect(screen.getByText('Draft')).toBeInTheDocument();
  expect(screen.getByText('Closed')).toBeInTheDocument();
});

it('lets a teacher find missing work and release saved marks together', async () => {
  const user = userEvent.setup();
  const pupil = {
    studentId: 'u1',
    studentEmail: 'late@school.test',
    status: 'not_submitted' as const,
    submissionId: null,
    effectiveDueAt: '2026-01-05T12:00:00Z',
    withdrawnAt: null,
  };
  releaseSubmissionGradeAction.mockResolvedValue({
    ok: false,
    message: 'Not now.',
  });
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  render(
    <SubmissionsView
      assignment={{
        id: 'a1',
        title: 'Lab report',
        dueAt: '2026-01-05T12:00:00Z',
        canManage: true,
        lifecycle: 'published',
        version: 1,
        availableFrom: null,
        closedAt: null,
        instructions: null,
        submissions: [{ ...submission, gradeReleasedAt: null }],
        roster: [
          pupil,
          {
            ...pupil,
            studentId: 'u2',
            studentEmail: 'done@school.test',
            status: 'marked',
            submissionId: submission.id,
          },
        ],
      }}
    />,
  );
  expect(screen.getByText('Missing')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Not handed in 1' }));
  expect(screen.queryByText('done@school.test')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Release all' }));
  expect(releaseSubmissionGradeAction).toHaveBeenCalledWith(
    'a1',
    submission.id,
  );
  expect(await screen.findByText(/could not be released/)).toBeInTheDocument();
});
