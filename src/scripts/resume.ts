import './resume/section-navigation';
import './resume/skills';
import { disclosure } from './resume/disclosure';

const formats = document.querySelector<HTMLDetailsElement>('.formats');
if (formats) {
  const panel = formats.querySelector('div')!;
  const setOpen = disclosure(formats, panel);
  panel.addEventListener('click', (event) => {
    if (!(event.target instanceof Element && event.target.closest('a'))) return;
    setOpen(false, event.detail > 0);
    if (event.detail === 0) formats.querySelector('summary')?.focus();
  });
  formats.addEventListener('focusout', (event) => {
    if (event.relatedTarget instanceof Node && !formats.contains(event.relatedTarget))
      setOpen(false, document.documentElement.dataset.input === 'pointer');
  });
}
