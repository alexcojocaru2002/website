import { randomBytes } from 'node:crypto';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { encryptWishlist, validateWishlist } from '../wishlist/crypto.mjs';

const privateDirectory = new URL('../.private/', import.meta.url);
const itemsFile = new URL('wishlist.json', privateDirectory);
const passwordFile = new URL('wishlist-password.txt', privateDirectory);
const outputFile = new URL('../wishlist/data.json', import.meta.url);

async function createIfMissing(path, contents) {
    try {
        await writeFile(path, contents, { flag: 'wx', mode: 0o600 });
    } catch (error) {
        if (error.code !== 'EEXIST') throw error;
    }
}

async function exists(path) {
    try {
        await access(path);
        return true;
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        return false;
    }
}

try {
    if (await exists(outputFile) && (!await exists(itemsFile) || !await exists(passwordFile))) {
        throw new Error('Restore both .private files before rebuilding the existing encrypted wishlist.');
    }
    await mkdir(privateDirectory, { recursive: true, mode: 0o700 });
    await createIfMissing(itemsFile, '{ "items": [], "boardGames": [] }\n');
    await createIfMissing(passwordFile, `${randomBytes(24).toString('base64url')}\n`);

    const wishlist = validateWishlist(JSON.parse(await readFile(itemsFile, 'utf8')));
    const password = (await readFile(passwordFile, 'utf8')).replace(/\r?\n$/, '');
    if (password.length < 16 || /[\r\n]/.test(password)) {
        throw new Error('Use a password of at least 16 characters, on a single line.');
    }
    const encrypted = await encryptWishlist(wishlist, password);
    await writeFile(outputFile, `${JSON.stringify(encrypted, null, 2)}\n`);
    const total = wishlist.items.length + wishlist.boardGames.reduce((sum, column) => sum + column.items.length, 0);
    console.log(`Encrypted ${total} wishlist item(s).`);
    console.log(`Local password: ${fileURLToPath(passwordFile)} (not included in Git).`);
    console.log('Publish wishlist/data.json with the rest of the site.');
} catch (error) {
    console.error(`Could not build wishlist: ${error.message}`);
    process.exitCode = 1;
}
