# Local 3D asset sources

The bundled GLB files are from the public-domain/CC0 asset mirror:

- Repository: https://github.com/Touhid-HZ/shooter-asset-library
- Manifest: https://github.com/Touhid-HZ/shooter-asset-library/blob/main/assets/manifest.json
- Kenney mini character (`rival-gangster.glb`): CC0, originally from Kenney mini-characters.
- Kenney pistol (`pistol.glb`): CC0, originally from Kenney weapon.
- Quaternius shotgun (`shotgun.glb`): CC0, originally from Quaternius 50-lowpoly-guns.
- Kenney street barrier (`street-barrier.glb`): CC0, originally from Kenney city-roads.

The local `GLTFLoader.js` is the Three.js r128 legacy loader. It is used because this project intentionally runs as a plain `index.html` with the existing global Three.js r150 build, rather than a module bundler. Three.js is distributed under the MIT license.

Models are loaded as visual children only. Existing gameplay hitboxes and obstacle collision data remain separate in `main.js`.
