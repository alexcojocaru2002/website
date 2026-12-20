import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, copyFile, writeFile, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { decryptWishlist, encryptWishlist, validateItems, validateWishlist } from '../wishlist/crypto.mjs';

const password = 'a test passphrase for the wishlist';
const emptyWishlist = { items: [], boardGames: [] };

test('empty wishlist can be unlocked', async () => {
    const data = await encryptWishlist([], password);
    assert.deepEqual(await decryptWishlist(data, password), emptyWishlist);
});

test('item names and links survive encryption, including Unicode', async () => {
    const items = [{ name: 'Cărți & coffee ☕', url: 'https://example.com/item?size=2&color=blue' }];
    const data = await encryptWishlist(items, password);
    assert.deepEqual(await decryptWishlist(data, password), { items, boardGames: [] });
    assert.equal(JSON.stringify(data).includes(items[0].name), false);
    assert.equal(JSON.stringify(data).includes(items[0].url), false);
    assert.equal(JSON.stringify(data).includes(password), false);
});

test('an incorrect password does not unlock the list', async () => {
    const data = await encryptWishlist([], password);
    await assert.rejects(decryptWishlist(data, 'a different password'), { name: 'OperationError' });
});

test('named items can have no link; supplied links must use HTTP or HTTPS', () => {
    assert.deepEqual(validateItems([{ name: 'An item' }]), [{ name: 'An item' }]);
    for (const items of [
        {}, [null], [{ name: '', url: 'https://example.com' }],
        [{ name: 'Item', url: null }],
        [{ name: 'Item', url: 'javascript:alert(1)' }],
        [{ name: 'Item', url: 'data:text/html,hello' }],
        [{ name: 'Item', url: '/relative-link' }],
        [{ name: 'Item', url: 'https://user:password@example.com' }],
    ]) {
        assert.throws(() => validateItems(items));
    }
});

test('both lists and all board game columns retain their order after unlocking', async () => {
    const wishlist = {
        title: 'A personal reminder',
        items: [{ name: 'First item' }, { name: 'Second item', url: 'https://example.com/item' }],
        boardGames: [
            { title: 'Group games', items: [{ name: 'First game' }, { name: 'Second game' }] },
            { title: 'Two player games', items: [{ name: 'Another game' }] },
            { title: 'Party games', items: [{ name: 'Last game' }] },
        ],
    };
    assert.deepEqual(await decryptWishlist(await encryptWishlist(wishlist, password), password), wishlist);
});

test('columns require a title and an item array', () => {
    for (const value of [
        {}, { items: [], boardGames: {} },
        { items: [], boardGames: [null] },
        { items: [], boardGames: [{ title: ' ', items: [] }] },
        { items: [], boardGames: [{ title: 'Games', items: {} }] },
    ]) {
        assert.throws(() => validateWishlist(value));
    }
});

test('a custom page title must contain text', () => {
    for (const title of [null, 123, '', '   ']) {
        assert.throws(() => validateWishlist({ ...emptyWishlist, title }), /title must be a non-empty string/);
    }
});

test('builder creates usable local files and preserves an existing list if a private file is missing', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'wishlist-test-'));
    await mkdir(join(directory, 'scripts'));
    await mkdir(join(directory, 'wishlist'));
    await copyFile(new URL('./build-wishlist.mjs', import.meta.url), join(directory, 'scripts/build-wishlist.mjs'));
    await copyFile(new URL('../wishlist/crypto.mjs', import.meta.url), join(directory, 'wishlist/crypto.mjs'));
    const build = () => execFileSync(process.execPath, [join(directory, 'scripts/build-wishlist.mjs')], { stdio: 'pipe' });
    build();

    const passwordPath = join(directory, '.private/wishlist-password.txt');
    const itemsPath = join(directory, '.private/wishlist.json');
    const dataPath = join(directory, 'wishlist/data.json');
    const localPassword = (await readFile(passwordPath, 'utf8')).trimEnd();
    assert.ok(localPassword.length >= 16);
    assert.deepEqual(await decryptWishlist(JSON.parse(await readFile(dataPath, 'utf8')), localPassword), emptyWishlist);

    const items = [{ name: 'Book', url: 'https://example.com/book' }];
    await writeFile(itemsPath, JSON.stringify(items));
    build();
    const published = await readFile(dataPath, 'utf8');
    assert.deepEqual(await decryptWishlist(JSON.parse(published), localPassword), { items, boardGames: [] });
    await unlink(passwordPath);
    assert.throws(build, /Restore both .private files/);
    assert.equal(await readFile(dataPath, 'utf8'), published);
});

test('builder accepts a chosen password and rejects an empty password without publishing changes', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'wishlist-password-test-'));
    await mkdir(join(directory, 'scripts'));
    await mkdir(join(directory, 'wishlist'));
    await copyFile(new URL('./build-wishlist.mjs', import.meta.url), join(directory, 'scripts/build-wishlist.mjs'));
    await copyFile(new URL('../wishlist/crypto.mjs', import.meta.url), join(directory, 'wishlist/crypto.mjs'));
    const build = () => execFileSync(process.execPath, [join(directory, 'scripts/build-wishlist.mjs')], { stdio: 'pipe' });
    build();

    const passwordPath = join(directory, '.private/wishlist-password.txt');
    const dataPath = join(directory, 'wishlist/data.json');
    const chosenPassword = 'test-code';
    await writeFile(passwordPath, `${chosenPassword}\n`);
    build();
    const published = await readFile(dataPath, 'utf8');
    assert.deepEqual(await decryptWishlist(JSON.parse(published), chosenPassword), emptyWishlist);
    assert.equal(published.includes(chosenPassword), false);

    for (const invalid of ['\n', '   \n', 'first\nsecond\n']) {
        await writeFile(passwordPath, invalid);
        assert.throws(build, /Use a non-empty password on a single line/);
        assert.equal(await readFile(dataPath, 'utf8'), published);
    }
});
