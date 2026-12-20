// Use the platform Web Crypto API in both Node.js and the browser.
const iterations = 600_000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function encode(bytes) {
    return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
}

function decode(value) {
    return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

async function deriveKey(password, salt, usage) {
    const material = await crypto.subtle.importKey(
        'raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey'],
    );
    return crypto.subtle.deriveKey(
        { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
        material,
        { name: 'AES-GCM', length: 256 },
        false,
        [usage],
    );
}

export function validateItems(items) {
    if (!Array.isArray(items)) throw new Error('Wishlist must be a JSON array.');
    return items.map((item) => {
        if (!item || typeof item.name !== 'string' || !item.name.trim()) {
            throw new Error('Each item needs a name.');
        }
        const name = item.name.trim();
        if (item.url === undefined) return { name };
        if (typeof item.url !== 'string') throw new Error('Item URLs must be strings.');
        const url = new URL(item.url);
        if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
            throw new Error('Item links must be HTTP or HTTPS URLs without credentials.');
        }
        return { name, url: url.href };
    });
}

export function validateWishlist(value) {
    // Keep earlier single-list source files and encrypted payloads readable.
    if (Array.isArray(value)) return { items: validateItems(value), boardGames: [] };
    if (!value || !Array.isArray(value.boardGames)) {
        throw new Error('Wishlist needs items and a boardGames array.');
    }
    if (value.title !== undefined && (typeof value.title !== 'string' || !value.title.trim())) {
        throw new Error('The wishlist title must be a non-empty string.');
    }
    return {
        ...(value.title !== undefined ? { title: value.title.trim() } : {}),
        items: validateItems(value.items),
        boardGames: value.boardGames.map((column) => {
            if (!column || typeof column.title !== 'string' || !column.title.trim()) {
                throw new Error('Each board game column needs a title.');
            }
            return { title: column.title.trim(), items: validateItems(column.items) };
        }),
    };
}

export async function encryptWishlist(wishlist, password) {
    const plaintext = encoder.encode(JSON.stringify(validateWishlist(wishlist)));
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(password, salt, 'encrypt');
    const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
    return { version: 1, salt: encode(salt), iv: encode(iv), ciphertext: encode(new Uint8Array(ciphertext)) };
}

export async function decryptWishlist(payload, password) {
    if (payload?.version !== 1 || typeof payload.salt !== 'string'
        || typeof payload.iv !== 'string' || typeof payload.ciphertext !== 'string') {
        throw new Error('Unsupported wishlist data.');
    }
    const salt = decode(payload.salt);
    const iv = decode(payload.iv);
    const ciphertext = decode(payload.ciphertext);
    if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 16) {
        throw new Error('Invalid wishlist data.');
    }
    const key = await deriveKey(password, salt, 'decrypt');
    const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
    return validateWishlist(JSON.parse(decoder.decode(plaintext)));
}
