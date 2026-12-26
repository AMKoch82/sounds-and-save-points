const buttons = Array.from(document.querySelectorAll('[data-filter]'));
const entries = Array.from(document.querySelectorAll('.entry[data-kind]'));
function filter(kind) {
  entries.forEach(entry => { entry.hidden = kind !== 'All' && entry.dataset.kind !== kind; });
  buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === kind)));
}
buttons.forEach(button => button.addEventListener('click', () => filter(button.dataset.filter)));
document.querySelectorAll('.pick').forEach(link => link.addEventListener('click', () => filter('All')));
const dialog = document.querySelector('#image-dialog');
const enlarged = dialog.querySelector('img');
let lastImage;
document.querySelectorAll('[data-gallery]').forEach(button => button.addEventListener('click', () => {
  lastImage = button;
  enlarged.src = button.dataset.gallery;
  enlarged.alt = button.querySelector('img').alt;
  dialog.showModal();
}));
dialog.querySelector('button').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => { enlarged.removeAttribute('src'); lastImage?.focus(); });
