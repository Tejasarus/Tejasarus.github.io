// Gameplay scene transforms and materials from level1 and sharedassets1.assets in the Android build.
const treeDodgeScene = {
  camera: { position: [-0.1, 2.1, -47.8], pitch: 13.255, fieldOfView: 60 },
  player: { position: [0, 0.195, -45], scale: [0.5, 0.5, 0.5], color: [0.0854, 0.9374, 0.9528], gloss: 1 },
  chassis: { position: [-0.01, 0.062, -44.973], scale: [0.5, 0.1, 0.7], color: [0, 0, 0] },
  gun: { position: [-0.01, 0.37, -44.738], scale: [0.1, 0.1, 0.7], color: [0, 0, 0] },
  ground: { position: [0, 0, 430], scale: [101, 1, 1000], color: [0.2919, 0.9906, 0.2850] },
  walls: [-50, 50].map(x => ({ position: [x, 0, 0], scale: [1, 3, 200], color: [0, 0.0717, 0.2925] })),
  trees: {
    obstacle: { wood: 'Group_152', leaves: 'Group_154', scale: [0.2, 0.15, 0.2] },
    background: { wood: 'Group_18', leaves: 'Group_20', scale: [0.2, 0.2, 0.2] }
  },
  wood: [0.7294, 0.4627, 0.2784],
  leaves: [0.2275, 0.5569, 0.3216]
};
