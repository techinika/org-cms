export interface ApplicantScore {
  id: string;
  name: string | null;
  email: string | null;
  tender_email: string | null;
  cover_letter: string | null;
  resume_url: string | null;
  score: number;
  reasoning: string;
}

interface ApplicationInput {
  id: string;
  name: string | null;
  email: string | null;
  tender_email: string | null;
  cover_letter: string | null;
  resume_url: string | null;
  company_name?: string | null;
  location?: string | null;
  proposal_url?: string | null;
}

export async function compareApplicants(
  opportunityTitle: string,
  opportunityDescription: string,
  requirements: string | null,
  applications: ApplicationInput[],
): Promise<ApplicantScore[]> {
  const minimalApplications = applications.map((app) => ({
    id: app.id,
    name: app.name ?? null,
    email: app.email ?? null,
    tender_email: app.tender_email ?? null,
    cover_letter: app.cover_letter ?? null,
    resume_url: app.resume_url ?? null,
    company_name: app.company_name ?? null,
    location: app.location ?? null,
    proposal_url: app.proposal_url ?? null,
  }));

  const res = await fetch("/api/ai/compare", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      opportunityTitle,
      opportunityDescription,
      requirements,
      applications: minimalApplications,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Unknown error" }));
    throw new Error(err.error || `AI worker returned ${res.status}`);
  }

  const data = (await res.json()) as { scores?: ApplicantScore[] };
  return Array.isArray(data.scores) ? data.scores : [];
}
