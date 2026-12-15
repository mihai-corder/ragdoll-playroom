# Ragdoll Playroom · 林间的糯米

An interactive WebGL portrait of Nuomi, a seal bicolor ragdoll. Watch the wireframe turn into a sunlit woodland scene, then click her ear, cheek, back, paw, or tail to get a different response.

![Front and side views of Nuomi, V3 on the left and V4 on the right](comparison/Nuomi-V3-V4.jpg)

[中文文档](README.zh-CN.md) · [Offline HTML](https://raw.githubusercontent.com/mihai-corder/ragdoll-playroom/main/index.html)

Download `index.html` and open it in a modern browser. No account, server, or network connection is required. Drag to orbit and scroll or pinch to zoom. Press **B** to switch between wireframe and the forest, or **Esc** to skip the intro. If WebGL 2 is unavailable, a 2D illustration mode keeps the basic interactions available.

```sh
npm ci
npm run build
npm test
```

`assets/Nuomi-Rig.glb` is an editable, lightweight export for Blender or another glTF editor. The WebGL scene generates its own full-detail model at runtime.

## Credits and licenses

Original project code: [MIT](LICENSE). The original Nuomi rig, bundled illustration layers and comparison render are available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); credit **Ragdoll Playroom (mihai-corder)**. The offline HTML contains both code and artwork, so the respective terms apply to each. Three.js retains its own MIT notice in [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt).

The woodland composition and atmosphere were inspired by Theo Tillberg’s [Feather](https://ttillberg.github.io/codevember-2026/12/). No source code, models, or imagery from Feather or the breed reference photos are redistributed here.
