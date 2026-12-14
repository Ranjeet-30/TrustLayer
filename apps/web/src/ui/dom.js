function line(parent, tag, copy) {
  const el = document.createElement(tag);
  el.textContent = copy;
  parent.append(el);
  return el;
}
