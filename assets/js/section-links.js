// Let native anchors scroll and move focus before cleaning the current URL.
function clearSectionFragment() {
  const id = location.hash.slice(1);
  if (id && document.getElementById(id)) {
    history.replaceState(history.state, '', location.pathname + location.search);
  }
}

window.addEventListener('pageshow', clearSectionFragment);
window.addEventListener('hashchange', clearSectionFragment);
