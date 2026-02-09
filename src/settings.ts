"use strict";

import { dataViewObjectsParser } from "powerbi-visuals-utils-dataviewutils";
import DataViewObjectsParser = dataViewObjectsParser.DataViewObjectsParser;

export class LineSettingsModel {
    public lineColor: string = "#0078D4";
    public lineThickness: number = 2;
    public showArea: boolean = false;
    public showDots: boolean = true;
}

export class VisualSettings extends DataViewObjectsParser {
    public lineSettings: LineSettingsModel = new LineSettingsModel();
}
