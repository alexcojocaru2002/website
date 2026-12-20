import { decryptWishlist } from './crypto.mjs?v=reminder-title';

const form = document.querySelector('#unlock-form');
const passwordInput = document.querySelector('#wishlist-password');
const unlockButton = form.querySelector('button');
const status = document.querySelector('#unlock-status');
const content = document.querySelector('#wishlist-content');
const list = document.querySelector('#wishlist-items');
const empty = document.querySelector('#wishlist-empty');
const count = document.querySelector('#item-count');
const lockButton = document.querySelector('#lock-wishlist');
const pageHeading = document.querySelector('#wishlist-heading');
const defaultHeading = pageHeading.textContent;
let attempt = 0;

function itemList(items) {
    const orderedList = document.createElement('ol');
    orderedList.className = 'wishlist-items';
    for (const item of items) {
        const row = document.createElement('li');
        if (item.url) {
            const link = document.createElement('a');
            link.textContent = item.name;
            link.href = item.url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            row.append(link);
        } else {
            row.textContent = item.name;
        }
        orderedList.append(row);
    }
    return orderedList;
}

function renderWishlist(wishlist) {
    pageHeading.textContent = wishlist.title || defaultHeading;
    pageHeading.classList.toggle('wishlist-reminder', Boolean(wishlist.title));
    list.replaceChildren();
    if (wishlist.items.length) list.append(itemList(wishlist.items));
    if (wishlist.boardGames.length) {
        if (wishlist.items.length) {
            const divider = document.createElement('hr');
            divider.className = 'wishlist-separator';
            list.append(divider);
        }
        const section = document.createElement('section');
        const heading = document.createElement('h2');
        heading.id = 'board-games-heading';
        heading.textContent = 'Board game suggestions';
        section.setAttribute('aria-labelledby', heading.id);
        const columns = document.createElement('div');
        columns.className = 'board-game-columns';
        for (const column of wishlist.boardGames) {
            const group = document.createElement('section');
            const title = document.createElement('h3');
            title.textContent = column.title;
            group.append(title, itemList(column.items));
            columns.append(group);
        }
        section.append(heading, columns);
        list.append(section);
    }
}

function lock({ focus = true } = {}) {
    attempt += 1;
    pageHeading.textContent = defaultHeading;
    pageHeading.classList.remove('wishlist-reminder');
    list.replaceChildren();
    count.textContent = '';
    empty.hidden = true;
    content.hidden = true;
    form.hidden = false;
    form.reset();
    form.removeAttribute('aria-busy');
    passwordInput.removeAttribute('aria-invalid');
    passwordInput.disabled = false;
    unlockButton.disabled = false;
    unlockButton.textContent = 'Unlock';
    status.textContent = '';
    if (focus) passwordInput.focus();
}

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const currentAttempt = ++attempt;
    const password = passwordInput.value;
    passwordInput.value = '';
    passwordInput.disabled = true;
    unlockButton.disabled = true;
    unlockButton.textContent = 'Unlocking…';
    form.setAttribute('aria-busy', 'true');
    passwordInput.removeAttribute('aria-invalid');
    status.textContent = '';

    let wishlist;
    try {
        let payload;
        try {
            const response = await fetch(new URL('./data.json', import.meta.url), { cache: 'no-store' });
            if (!response.ok) throw new Error('Unavailable wishlist');
            payload = await response.json();
        } catch {
            throw new Error('Could not load the wishlist. Please try again.');
        }
        wishlist = await decryptWishlist(payload, password);
    } catch (error) {
        if (currentAttempt !== attempt) return;
        if (error.name === 'OperationError') {
            status.textContent = 'That password didn’t unlock the list. Please try again.';
            passwordInput.setAttribute('aria-invalid', 'true');
        } else {
            status.textContent = error.message === 'Could not load the wishlist. Please try again.'
                ? error.message : 'The wishlist could not be opened. Please contact the owner.';
        }
        passwordInput.disabled = false;
        unlockButton.disabled = false;
        unlockButton.textContent = 'Unlock';
        form.removeAttribute('aria-busy');
        passwordInput.focus();
        return;
    }

    if (currentAttempt !== attempt) return;
    renderWishlist(wishlist);
    const total = wishlist.items.length + wishlist.boardGames.reduce((sum, column) => sum + column.items.length, 0);
    count.textContent = `${total} ${total === 1 ? 'item' : 'items'}`;
    empty.hidden = total !== 0;
    form.hidden = true;
    form.removeAttribute('aria-busy');
    content.hidden = false;
    pageHeading.focus();
});

lockButton.addEventListener('click', () => lock());
// Clear decrypted content before the page enters the browser's back/forward cache.
window.addEventListener('pagehide', () => lock({ focus: false }));

if (globalThis.crypto?.subtle) {
    passwordInput.disabled = false;
    unlockButton.disabled = false;
} else {
    status.textContent = 'Please open this page over HTTPS, or use localhost for a local preview.';
}
