import type { Lang } from '@/lib/i18n';
import { getWorkflowCopy } from '@/lib/workflowCopy';

interface Props {
  lang: Lang;
  hasImage: boolean;
  hasResult: boolean;
  onNewPatient: () => void;
}

export function WorkflowGuide({ lang, hasImage, hasResult, onNewPatient }: Props) {
  const text = getWorkflowCopy(lang);
  const currentStep = hasResult ? 2 : hasImage ? 1 : 0;
  return (
    <section className="workflow-guide" aria-label={text.title}>
      <div className="workflow-heading">
        <div><h2>{text.title}</h2><p>{text.subtitle}</p></div>
        <button className="workflow-secondary" onClick={onNewPatient}>{text.newPatient}</button>
      </div>
      <ol className="workflow-steps">
        {text.steps.map((step, index) => (
          <li key={step} aria-current={index === currentStep ? 'step' : undefined} className={index <= currentStep ? 'is-active' : ''}>
            <span aria-hidden="true">{index < currentStep ? '✓' : index + 1}</span>{step}
          </li>
        ))}
      </ol>
    </section>
  );
}
