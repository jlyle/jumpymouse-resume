import type { Metadata } from "next";
import { Page } from "@/components/Page";

export const metadata: Metadata = {
  title: "Transition Resources",
  description: "Official programs for transitioning service members and veterans: DoD TAP, SkillBridge, VA employment and education benefits, and skills translators.",
};

const GROUPS: { title: string; links: { name: string; href: string; text: string }[] }[] = [
  {
    title: "Getting out",
    links: [
      {
        name: "DoD Transition Assistance Program (TAP)",
        href: "https://www.dodtap.mil/dodtap/app/home",
        text: "The official TAP site — required counseling and courses before separation, plus your VMET document.",
      },
      {
        name: "Military OneSource — Transition",
        href: "https://www.militaryonesource.mil/transition/transition-assistance-program/",
        text: "Timelines, checklists and free counseling for service members and families.",
      },
      {
        name: "DOL VETS — Employment Workshop",
        href: "https://www.dol.gov/agencies/vets/programs/tap",
        text: "The Department of Labor's part of TAP: job search, resumes and interviewing.",
      },
    ],
  },
  {
    title: "Civilian experience before you separate",
    links: [
      {
        name: "DoD SkillBridge",
        href: "https://skillbridge.osd.mil/",
        text: "Train or intern with a civilian employer during your last 180 days of service, with command approval.",
      },
      {
        name: "Credentialing Opportunities On-Line (COOL)",
        href: "https://cool.osd.mil/",
        text: "Find civilian certifications and licenses that match your military training.",
      },
    ],
  },
  {
    title: "Translating your skills",
    links: [
      {
        name: "O*NET Military Crosswalk",
        href: "https://www.onetonline.org/crosswalk/MOC",
        text: "Enter your rating, MOS or AFSC to see matching civilian occupations and the words employers use.",
      },
      {
        name: "My Next Move for Veterans",
        href: "https://www.mynextmove.org/vets/",
        text: "Explore careers that fit your military experience and interests.",
      },
    ],
  },
  {
    title: "VA benefits for work and school",
    links: [
      {
        name: "VA Careers & Employment",
        href: "https://www.va.gov/careers-employment/",
        text: "Veteran Readiness and Employment (VR&E), career counseling and job resources.",
      },
      {
        name: "VA Education & Training (GI Bill)",
        href: "https://www.va.gov/education/",
        text: "Use your GI Bill and other education benefits for degrees, certifications and training.",
      },
    ],
  },
];

export default function ResourcesPage() {
  return (
    <Page
      eyebrow="Resources"
      title="Transition resources"
      intro="Free, official programs worth knowing about. These are government sites — Jumpymouse isn't affiliated with them."
    >
      <div className="space-y-10">
        {GROUPS.map((g) => (
          <section key={g.title}>
            <h2 className="text-xl font-bold text-gold">{g.title}</h2>
            <ul className="mt-4 grid gap-3">
              {g.links.map((l) => (
                <li key={l.href}>
                  <a
                    href={l.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-xl border border-line bg-panel p-4 hover:border-gold/60"
                  >
                    <span className="font-semibold text-text">
                      {l.name} <span aria-hidden className="text-gold">↗</span>
                    </span>
                    <span className="mt-1 block text-sm text-muted">{l.text}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Page>
  );
}
