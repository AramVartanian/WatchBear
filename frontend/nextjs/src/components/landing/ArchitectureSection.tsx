import { ArchitectureGraph } from './ArchitectureGraph'
import { SectionIntro } from './SectionIntro'

export function ArchitectureSection() {
  return (
    <section id="architecture" aria-labelledby="architecture-title" className="shell scroll-mt-24 pb-32">
      <SectionIntro id="architecture-title" title="From a list of transactions to an alert you can read.">
        The database sits in the middle. The rule engine reads transactions from
        it and writes alerts back. The backend is the only way out, and the
        frontend draws one view per alert type.
      </SectionIntro>

      <div data-reveal className="mt-12">
        <ArchitectureGraph />
      </div>

      <p data-reveal className="mt-8 max-w-[68ch] leading-relaxed text-muted">
        We agreed the API contract (OpenAPI) early, so frontend and backend were
        built in parallel. Everything runs in Docker, and during the course it ran
        on Kubernetes, deployed through GitLab CI.
      </p>
    </section>
  )
}
