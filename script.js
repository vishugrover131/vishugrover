const SECTIONS = [
  { key: 'background', label: 'Background', type: 'text' },
  { key: 'objective', label: 'Objective', type: 'text' },
  { key: 'targetAudience', label: 'Target Audience', type: 'text' },
  { key: 'keyMessage', label: 'Key Message', type: 'text' },
  { key: 'toneAndStyle', label: 'Tone & Style', type: 'text' },
  { key: 'deliverables', label: 'Deliverables', type: 'list' },
  { key: 'mandatories', label: 'Mandatories', type: 'list' },
  { key: 'timeline', label: 'Timeline', type: 'text' },
  { key: 'budget', label: 'Budget', type: 'text' },
  { key: 'successMetrics', label: 'Success Metrics', type: 'list' },
  { key: 'notes', label: 'Notes', type: 'text' }
];

const form = document.getElementById('brief-form');
const generateBtn = document.getElementById('generate-btn');
const errorBanner = document.getElementById('error-banner');
const errorMessage = document.getElementById('error-message');
const errorDismiss = document.getElementById('error-dismiss');
const resultSection = document.getElementById('result');
const resultTitle = document.getElementById('result-title');
const resultBody = document.getElementById('result-body');
const copyBtn = document.getElementById('copy-btn');

let currentBrief = null;

function showError(message) {
  errorMessage.textContent = message;
  errorBanner.hidden = false;
}

function hideError() {
  errorBanner.hidden = true;
}

errorDismiss.addEventListener('click', hideError);

function renderBrief(brief) {
  currentBrief = brief;
  resultTitle.textContent = brief.title || 'Creative Brief';
  resultBody.innerHTML = '';

  for (const section of SECTIONS) {
    const value = brief[section.key];
    if (!value || (Array.isArray(value) && value.length === 0)) continue;

    const wrapper = document.createElement('section');
    const heading = document.createElement('h3');
    heading.textContent = section.label;
    wrapper.appendChild(heading);

    if (section.type === 'list') {
      const list = document.createElement('ul');
      for (const item of value) {
        const li = document.createElement('li');
        li.textContent = item;
        list.appendChild(li);
      }
      wrapper.appendChild(list);
    } else {
      const p = document.createElement('p');
      p.textContent = value;
      wrapper.appendChild(p);
    }

    resultBody.appendChild(wrapper);
  }

  resultSection.hidden = false;
  resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function briefToMarkdown(brief) {
  const lines = [`# ${brief.title || 'Creative Brief'}`, ''];
  for (const section of SECTIONS) {
    const value = brief[section.key];
    if (!value || (Array.isArray(value) && value.length === 0)) continue;
    lines.push(`## ${section.label}`);
    if (section.type === 'list') {
      for (const item of value) lines.push(`- ${item}`);
    } else {
      lines.push(value);
    }
    lines.push('');
  }
  return lines.join('\n').trim();
}

async function copyBriefToClipboard() {
  if (!currentBrief) return;
  const markdown = briefToMarkdown(currentBrief);
  try {
    await navigator.clipboard.writeText(markdown);
    const original = copyBtn.textContent;
    copyBtn.textContent = 'Copied!';
    setTimeout(() => {
      copyBtn.textContent = original;
    }, 1500);
  } catch {
    showError('Could not copy to clipboard — please copy manually.');
  }
}

copyBtn.addEventListener('click', copyBriefToClipboard);

function setLoading(isLoading) {
  generateBtn.disabled = isLoading;
  generateBtn.textContent = isLoading ? 'Generating…' : 'Generate Brief';
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  hideError();

  const idea = form.idea.value.trim();
  if (!idea) {
    showError('Please describe your idea first.');
    return;
  }

  const payload = {
    idea,
    projectName: form.projectName.value.trim(),
    deliverableType: form.deliverableType.value,
    targetAudience: form.targetAudience.value.trim(),
    deadline: form.deadline.value.trim(),
    tone: form.tone.value
  };

  setLoading(true);
  resultSection.hidden = true;

  try {
    const response = await fetch('/api/generate-brief', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      showError(data.message || 'Generation failed — try again shortly.');
      return;
    }

    renderBrief(data.brief);
  } catch {
    showError('Network error reaching the server — try again.');
  } finally {
    setLoading(false);
  }
});
