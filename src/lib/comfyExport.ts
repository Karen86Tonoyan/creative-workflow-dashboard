// Eksport workflow ALFA do formatu ComfyUI API JSON (prompt format)
export interface ExportNode {
  id: string;
  title: string;
  type: string;
  inputs: { name: string; type: string }[];
  outputs: { name: string; type: string }[];
  fields?: { label: string; value: string }[];
  subtitle?: string;
}

export interface ExportConnection {
  from: string;
  fromPort: string;
  to: string;
  toPort: string;
}

const CLASS_TYPE: Record<string, string> = {
  model: "CheckpointLoaderSimple",
  sampler: "KSampler",
  prompt: "CLIPTextEncode",
  output: "SaveImage",
  vae: "VAEDecode",
  latent: "EmptyLatentImage",
  banana: "BananaNode",
};

const NUM_FIELDS = new Set(["seed", "steps", "width", "height", "batch_size"]);
const FLOAT_FIELDS = new Set(["cfg", "denoise"]);

function coerceValue(label: string, value: string): string | number {
  const k = label.toLowerCase();
  if (NUM_FIELDS.has(k)) {
    const n = parseInt(value, 10);
    return Number.isFinite(n) ? n : 0;
  }
  if (FLOAT_FIELDS.has(k)) {
    const n = parseFloat(value);
    return Number.isFinite(n) ? n : 0;
  }
  return value;
}

export function toComfyUIJson(
  nodes: ExportNode[],
  conns: ExportConnection[]
): Record<string, { class_type: string; inputs: Record<string, unknown> }> {
  const out: Record<string, { class_type: string; inputs: Record<string, unknown> }> = {};

  for (const node of nodes) {
    const inputs: Record<string, unknown> = {};

    // pola → inputs
    for (const f of node.fields || []) {
      inputs[f.label] = coerceValue(f.label, f.value);
    }
    // subtitle modelu → ckpt_name
    if (node.type === "model" && node.subtitle) {
      inputs["ckpt_name"] = node.subtitle;
    }

    // połączenia → [node_id, output_index]
    for (const c of conns) {
      if (c.to !== node.id) continue;
      const src = nodes.find((n) => n.id === c.from);
      if (!src) continue;
      const outIdx = src.outputs.findIndex((o) => o.name === c.fromPort);
      inputs[c.toPort] = [c.from, Math.max(outIdx, 0)];
    }

    out[node.id] = {
      class_type: CLASS_TYPE[node.type] || node.title,
      inputs,
    };
  }
  return out;
}

export function downloadComfyJson(nodes: ExportNode[], conns: ExportConnection[], filename = "workflow-comfyui.json") {
  const json = JSON.stringify(toComfyUIJson(nodes, conns), null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
