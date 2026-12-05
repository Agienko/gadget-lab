import {mkdir, readdir, readFile, rename, rm, writeFile} from 'node:fs/promises';
import {AssetPack, createNewAssetAt} from '@assetpack/core';
import {audio} from '@assetpack/core/ffmpeg';
import {compress} from '@assetpack/core/image';
import {json} from '@assetpack/core/json';
import {pixiManifest} from '@assetpack/core/manifest';
import {spineAtlasCompress} from '@assetpack/core/spine';
import {texturePacker, texturePackerCompress} from '@assetpack/core/texture-packer';
import {webfont} from '@assetpack/core/webfont';

const compression = {avif: true, webp: true, png: true, jpg: false};
const formats = ['avif', 'webp', 'png', 'webm', 'm4a'];
const atlasCompress = texturePackerCompress(compression);
const assetPack = new AssetPack({
    entry: './assets-source',
    output: './public/assets',
    cache: false,
    strict: true,
    assetSettings: [
        {files: ['textures'], metaData: {tps: true}},
        {files: ['atlases/**/*.json'], metaData: {tps: true, prepacked: true}},
        {files: ['atlases/**/*.{png,jpg,jpeg}'], metaData: {mIgnore: true}},
        {files: ['bitmap-fonts/**/*.{png,jpg,jpeg}'], metaData: {mIgnore: true}},
        {files: ['bitmap-fonts/**/*.{xml,fnt}'], metaData: {bitmapFont: true}},
        {files: ['**/*.ttf'], metaData: {wf: true}}
    ],
    pipes: [
        webfont(),
        audio({
            inputs: ['.wav', '.mp3', '.ogg', '.flac', '.aac', '.m4a', '.webm'],
            outputs: [
                {
                    formats: ['.m4a'],
                    recompress: false,
                    options: {audioCodec: 'aac', audioBitrate: 128}
                },
                {
                    formats: ['.mp3'],
                    recompress: true,
                    options: {
                        audioCodec: 'libmp3lame',
                        audioBitrate: 96
                    }
                },

            ]
        }),
        texturePacker({
            resolutionOptions: {
                maximumTextureSize: 4096,
                resolutions: {
                    default: 1
                }
            },
            texturePacker: {
                nameStyle: 'short',
                removeFileExtension: true,
            },
        }),
        compress(compression),
        {
            ...atlasCompress,
            async transform(asset, options) {
                const assets = await atlasCompress.transform.call(this, asset, options);
                if (asset.metaData.prepacked) {
                    for (const atlas of assets) atlas.metaData.mIgnore = false;
                }
                return assets;
            }
        },
        spineAtlasCompress(compression),
        {
            name: 'bitmap-font-compress',
            defaultOptions: {},
            test: (asset) => asset.metaData.bitmapFont && ['.xml', '.fnt'].includes(asset.extension),
            async transform(asset) {
                return ['avif', 'webp', 'png'].map((format) => {
                    const font = createNewAssetAt(asset, asset.filename.replace(/\.(xml|fnt)$/, `.${format}.$1`));
                    font.buffer = Buffer.from(asset.buffer.toString().replace(
                        /((?:<page\b[^>]*|^page\b[^\r\n]*)\bfile\s*=\s*["'][^"']+)\.(?:png|jpe?g)(["'])/gm,
                        `$1.${format}$2`
                    ));
                    return font;
                });
            }
        },
        json(),
        pixiManifest({
            trimExtensions: true,
            createShortcuts: true,
            srcSortOptions: (sources) => sources.sort((a, b) => {
                const aFormat = formats.findIndex((format) => a.includes(`.${format}`));
                const bFormat = formats.findIndex((format) => b.includes(`.${format}`));
                return aFormat - bFormat;
            })
        })
    ]
});

await rm('./public/assets', {recursive: true, force: true});
await assetPack.run();

const manifestPath = './public/assets/manifest.json';
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
await mkdir('./public/assets/textures', {recursive: true});
for (const file of await readdir('./public/assets')) {
    if (file === 'atlases') {
        await rename('./public/assets/atlases', './public/assets/textures/atlases');
    }
    if (/^textures(?:[.@-].*)?\.(?:avif|webp|png|json)$/.test(file)) {
        await rename(`./public/assets/${file}`, `./public/assets/textures/${file}`);
    }
}
for (const bundle of manifest.bundles) {
    for (const asset of bundle.assets) {
        if (asset.data?.tags?.tps && asset.alias.includes('textures')) {
            asset.src = asset.src.map((src) => `textures/${src}`);
        }
        asset.src = asset.src.map((src) => src.startsWith('atlases/') ? `textures/${src}` : src);
        if (asset.data?.tags?.bitmapFont) {
            asset.src = asset.src.map((src) => ({src, format: src.split('.').at(-2)}));
        }
    }
}
await writeFile(manifestPath, JSON.stringify(manifest));

