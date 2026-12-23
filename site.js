// Fade between pages without a full reload. Anything that isn't a page of
// this site (e.g. /djset-generator/) falls back to a normal page load.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let shownPath = location.pathname;

async function loadContent(url, push) {
  const area = document.getElementById('content');
  area.classList.add('fade-out');
  try {
    const [html] = await Promise.all([
      fetch(url).then(res => { if (!res.ok) throw res.status; return res.text(); }),
      new Promise(done => setTimeout(done, reduceMotion ? 0 : 250))
    ]);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const next = doc.getElementById('content');
    if (!next) throw 'not a page of this site';
    if (push) history.pushState(null, '', url);
    shownPath = location.pathname;
    area.innerHTML = next.innerHTML;
    document.title = doc.title;
    window.scrollTo(0, 0);
    area.classList.remove('fade-out');
  } catch (err) {
    location.href = url;
  }
}

document.addEventListener('click', e => {
  const ssh = e.target.closest('#ssh-btn');
  if (ssh) {
    navigator.clipboard.writeText(ssh.dataset.key).then(
      () => { ssh.textContent = 'Copied!'; },
      () => { ssh.textContent = 'Copy failed'; }
    ).then(() => setTimeout(() => { ssh.textContent = 'Copy Public SSH Key'; }, 2000));
    return;
  }
  const link = e.target.closest('a');
  if (!link || link.origin !== location.origin || link.hash || link.target === '_blank') return;
  // Leave "open in new tab" clicks to the browser
  if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  loadContent(link.href, true);
});

window.addEventListener('popstate', () => {
  if (location.pathname !== shownPath) loadContent(location.href, false);
});

// Coming back from another site can restore a page that was mid-fade
window.addEventListener('pageshow', () => {
  document.getElementById('content').classList.remove('fade-out');
});
