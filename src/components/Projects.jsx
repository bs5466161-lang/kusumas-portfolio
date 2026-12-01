import { useState } from 'react';
import { ArrowUpRight, FolderKanban, X } from 'lucide-react';
import { ACADEMIC_PROJECTS } from '../data/portfolioData';

export default function Projects() {
  const [selectedProject, setSelectedProject] = useState(null);

  return (
    <section id="projects" className="section">
      <div className="container">
        <div className="section-header">
          <span className="section-eyebrow">
            <FolderKanban size={15} aria-hidden="true" />
            Academic Work
          </span>
          <h2 className="section-title">Academic Projects</h2>
          <p className="section-subtitle">
            Applied research and community outreach initiatives exploring biochemical assessment,
            dietary patterns, and healthy living awareness.
          </p>
        </div>

        <div className="grid-2">
          {ACADEMIC_PROJECTS.map((project) => (
            <article key={project.id} className="card" style={{ display: 'flex', flexDirection: 'column' }}>
              <h3 style={{ margin: '0 0 12px', color: 'var(--forest)', fontSize: '1.22rem' }}>
                {project.title}
              </h3>
              <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.96rem' }}>
                {project.shortDescription}
              </p>

              <div className="tag-list">
                {project.tags.map((tag) => (
                  <span key={tag} className="tag">
                    {tag}
                  </span>
                ))}
              </div>

              <div style={{ marginTop: 'auto' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setSelectedProject(project)}
                >
                  View Project Details
                  <ArrowUpRight size={16} aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      {selectedProject && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
          onClick={() => setSelectedProject(null)}
        >
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="modal-close"
              aria-label="Close project details"
              onClick={() => setSelectedProject(null)}
            >
              <X size={18} />
            </button>

            <span className="section-eyebrow">Academic Project Details</span>
            <h3
              id="project-modal-title"
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.75rem',
                color: 'var(--forest)',
                margin: '4px 0 14px',
              }}
            >
              {selectedProject.title}
            </h3>

            <p style={{ color: 'var(--charcoal)', marginBottom: '16px' }}>
              {selectedProject.modalDetails.overview}
            </p>

            <h4 style={{ margin: '0 0 10px', color: 'var(--forest)' }}>Key Focus Areas</h4>
            <ul style={{ paddingLeft: '20px', margin: '0 0 18px', color: 'var(--muted)' }}>
              {selectedProject.modalDetails.focusAreas.map((area) => (
                <li key={area} style={{ marginBottom: '6px' }}>
                  {area}
                </li>
              ))}
            </ul>

            <div
              style={{
                padding: '14px 16px',
                borderRadius: '12px',
                backgroundColor: 'var(--sage-light)',
                color: 'var(--forest)',
                fontSize: '0.92rem',
              }}
            >
              <strong>Learning Outcome:</strong> {selectedProject.modalDetails.outcome}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
