# Volumetric Cloud — Cloud Simulator

English | [日本語](README.ja.md)

A browser viewer that renders the sky above a sea of clouds with Three.js and WebGL 2.

Built with GPT-6.3 (xhigh).

[![Screenshot of Volumetric Cloud](preview.png)](https://shuya-tamaru.github.io/volmetric_cloud/)

**[Open the live demo](https://shuya-tamaru.github.io/volmetric_cloud/)**

## Running

WebGL 2 and hardware acceleration are required. If it runs slowly, lower the render quality (描画品質) to Standard (標準) or Light (軽量).

For development, run the following with Node.js 22.19 and open the URL shown in the terminal.

```sh
npm ci
npm run dev
```

## Controls

The interface is in Japanese; the labels are given in parentheses.

| Input | Action |
| --- | --- |
| Drag the sky, or focus the sky and use the arrow keys | Look around |
| Wheel, pinch | Zoom |
| Shift + wheel | Change camera altitude |
| Double-click, R, target button | Return to the current preset's viewpoint |
| Space, play button | Play / pause. While paused, detail keeps refining |
| H, eye button | Show / hide the interface |
| Reset at the top right of the panel | Restore clouds, light, wind and view to the selected preset |
| Camera button | Save the sky as a PNG without the interface. 1920–2560 px on the long side, 32 frames accumulated |

Presets: Cumulus (積雲), Sea of clouds (雲海), Sunset (夕焼け), Overcast (曇天) and Moonlit night (月夜). The Clouds tab (雲) adjusts shape and density, Light (光) the sun or moon position and atmospheric haze, and Wind (風) how the clouds drift. Wind direction is where the clouds move to: 0° is north, 90° is east. Settings reset when you switch presets or reload.

## How it renders

- `src/clouds.glsl` integrates cloud density along each view ray. Large cumulus shapes are combined with tiled Perlin and Worley noise at different scales.
- Density is also sampled toward the light source to draw transmitted light and self-shadowing. Multiple scattering and sky colour are real-time approximations. Wind motion and shape changes are noise-based; there is no weather-grade fluid simulation.
- `src/renderer.js` blends previous frames, reprojected by wind motion and depth, to reduce grain. Internal resolution is lowered while interacting or playing to keep the frame rate up.
- `src/presets.js` defines the presets and their initial viewpoints. The WebP files are thumbnails only; the sky is not drawn from photos or video.

## Build and test

| Command | Output |
| --- | --- |
| `npm run build` | `dist/` for static hosting. Serve the whole folder |
| `npm run preview` | Serve the build locally |
| `npm run noise` | Regenerate the 3D texture `assets/volume.bin` from a fixed seed |
| `npm run thumbnails` | Render each preset in Chromium and update the thumbnails |
| `npm test` | Build, then check controls, PNG export, mobile width and page title in Chromium |

Tests and thumbnails use Playwright's Chromium. If it is not installed, run `npx playwright install chromium`.

Pushing to `main` builds the site with GitHub Actions and publishes it to GitHub Pages.
