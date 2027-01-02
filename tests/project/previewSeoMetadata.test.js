import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

async function readText(relativePath) {
    return readFile(new URL(`../../${relativePath}`, import.meta.url), 'utf8');
}

test('public root page should describe the browser app and link to image and video tools', async () => {
    const html = await readText('public/index.html');

    assert.match(html, /href="\.\/dev-preview\.html"/i);
    assert.match(html, /href="\.\/video-preview\.html"/i);
    assert.match(html, /Your files stay on your device/i);
    assert.doesNotMatch(html, /name="robots"|rel="canonical"/i);
});

test('website and preview pages should use English language metadata and copy', async () => {
    for (const relativePath of [
        'public/index.html',
        'public/dev-preview.html',
        'public/video-preview.html',
        'public/privacy.html',
        'public/tampermonkey-worker-probe.html'
    ]) {
        const html = await readText(relativePath);
        assert.match(html, /<html\s+lang="en"/i, `${relativePath} should declare English`);
        assert.doesNotMatch(html, /[\u3400-\u9fff]/, `${relativePath} should contain English copy`);
    }

    for (const relativePath of ['public/dev-preview.html', 'public/video-preview.html']) {
        const html = await readText(relativePath);
        assert.doesNotMatch(html, /<meta\s+name="robots"\s+content="[^"]*noindex/i);
    }

    for (const relativePath of ['src/app.js', 'src/video-app.js']) {
        const source = await readText(relativePath);
        assert.doesNotMatch(source, /[\u3400-\u9fff]/, `${relativePath} should contain English UI strings`);
    }
});

test('image and video pages should load the configured AdSense Auto ads script', async () => {
    for (const relativePath of ['public/dev-preview.html', 'public/video-preview.html']) {
        const html = await readText(relativePath);
        assert.match(
            html,
            /<script\s+async\s+src="https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=ca-pub-9172447280236259"\s+crossorigin="anonymous"><\/script>/i,
            `${relativePath} should load the AdSense script for the configured publisher`
        );
    }
});

test('ads.txt should authorize the configured AdSense publisher with Google', async () => {
    const adsTxt = await readText('public/ads.txt');

    assert.equal(adsTxt, 'google.com, pub-9172447280236259, DIRECT, f08c47fec0942fa0\n');
});

test('AdSense pages should link to a privacy policy with Google advertising disclosures', async () => {
    const policy = await readText('public/privacy.html');

    for (const relativePath of ['public/dev-preview.html', 'public/video-preview.html']) {
        const html = await readText(relativePath);
        assert.match(html, /href="\.\/privacy\.html"/i, `${relativePath} should link to the privacy policy`);
    }
    assert.match(policy, /Google AdSense ads/i);
    assert.match(policy, /Third-party vendors, including Google, use\s+cookies/i);
    assert.match(policy, /Google's advertising cookies allow Google and its partners/i);
    assert.match(policy, /https:\/\/www\.google\.com\/settings\/ads/);
    assert.match(policy, /https:\/\/www\.aboutads\.info\/choices\//);
});

test('public root page should provide the userscript download', async () => {
    const html = await readText('public/index.html');

    assert.match(html, /href="userscript\/gemini-watermark-remover\.user\.js"/i);
});

test('Vercel and Render should publish the built app and route the site root to the image tool', async () => {
    const vercel = JSON.parse(await readText('vercel.json'));
    const render = await readText('render.yaml');
    const build = await readText('build.js');

    assert.equal(vercel.outputDirectory, 'dist');
    assert.equal(vercel.rewrites.find((route) => route.source === '/')?.destination, '/dev-preview.html');
    assert.match(vercel.installCommand, /pnpm install --frozen-lockfile/);
    assert.match(vercel.buildCommand, /pnpm build/);
    assert.match(build, /cpSync\('public\/dev-preview\.html', 'dist\/index\.html'\)/);
    assert.match(render, /runtime:\s*static/);
    assert.match(render, /staticPublishPath:\s*\.\/dist/);
    assert.match(render, /source:\s*\/\s*\n\s+destination:\s*\/dev-preview\.html/);
    assert.match(render, /Cross-Origin-Embedder-Policy/);
});

test('internal dev preview page should retain the browser preview app entry', async () => {
    const html = await readText('public/dev-preview.html');

    assert.match(html, /id="uploadArea"/i);
    assert.match(html, /id="pasteArea"[^>]+tabindex="0"/i);
    assert.match(await readText('public/dev-preview.css'), /\.paste-area:focus-visible/);
    assert.match(html, /press Ctrl\+V or ⌘\+V to process it/i);
    assert.match(html, /id="comparisonContainer"/i);
    assert.match(html, /<script\s+src="app\.js"><\/script>/i);
});

test('successful image and video downloads return users to the homepage', async () => {
    const imageApp = await readText('src/app.js');
    const videoApp = await readText('src/video-app.js');

    assert.match(imageApp, /a\.click\(\);\s*window\.setTimeout\(\(\) => window\.location\.assign\('\/'\), 1500\);/);
    assert.match(videoApp, /function returnHomeAfterDownload\(\)[\s\S]*?window\.location\.assign\('\/'\)/);
    assert.match(videoApp, /if \(summary\.done > 0\) returnHomeAfterDownload\(\)/);
    assert.match(videoApp, /else returnHomeAfterDownload\(\)/);
});

test('internal dev preview page should not depend on external Tailwind CDN', async () => {
    const html = await readText('public/dev-preview.html');

    assert.doesNotMatch(html, /cdn\.tailwindcss\.com/i);
    assert.doesNotMatch(html, /\btailwind\.config\b/i);
    assert.match(html, /href="dev-preview\.css"/i);
});

test('internal dev preview page should support multi-file image batches without old zip download UI', async () => {
    const html = await readText('public/dev-preview.html');

    assert.match(html, /<input[^>]+id="fileInput"[^>]+\bmultiple\b/i);
    assert.match(html, /id="multiPreview"/i);
    assert.match(html, /id="imageList"/i);
    assert.match(html, /id="progressText"/i);
    assert.doesNotMatch(html, /id="downloadAllBtn"/i);
});

test('internal dev preview page should not expose language switch, theme toggle, or html i18n hooks', async () => {
    const html = await readText('public/dev-preview.html');

    assert.doesNotMatch(html, /id="langSwitch"/i);
    assert.doesNotMatch(html, /id="themeToggle"/i);
    assert.doesNotMatch(html, /data-i18n="/i);
    assert.doesNotMatch(html, /\bdark:/i);
});
