export interface TrainingExample {
  id: string;
  label: string;
  base64: string;
  mimeType: string;
}

export interface BoundingBox {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

export interface DetectedObject {
  label: string;
  box_2d: BoundingBox;
  confidence?: number;
}

export interface DetectionResult {
  objects: DetectedObject[];
}

export enum AppState {
  IDLE = 'IDLE',
  DETECTING = 'DETECTING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR',
}