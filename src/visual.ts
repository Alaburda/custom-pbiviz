"use strict";

import powerbi from "powerbi-visuals-api";
import * as d3 from "d3";
import { VisualSettings } from "./settings";

import VisualConstructorOptions = powerbi.extensibility.visual.VisualConstructorOptions;
import VisualUpdateOptions = powerbi.extensibility.visual.VisualUpdateOptions;
import IVisual = powerbi.extensibility.visual.IVisual;
import DataView = powerbi.DataView;
import IVisualHost = powerbi.extensibility.visual.IVisualHost;

import "./../style/visual.less";

interface DataPoint {
    date: Date;
    value: number;
}

type FilterKey = "ALL" | "YTD" | "L12M" | "L6M" | "L3M" | "L1M";

interface FilterDef {
    key: FilterKey;
    label: string;
}

const FILTERS: FilterDef[] = [
    { key: "ALL", label: "All" },
    { key: "YTD", label: "YTD" },
    { key: "L12M", label: "12 Mo" },
    { key: "L6M", label: "6 Mo" },
    { key: "L3M", label: "3 Mo" },
    { key: "L1M", label: "1 Mo" },
];

export class Visual implements IVisual {
    private target: HTMLElement;
    private host: IVisualHost;
    private settings: VisualSettings;

    private root: d3.Selection<HTMLDivElement, unknown, null, undefined>;
    private filterBar: d3.Selection<HTMLDivElement, unknown, null, undefined>;
    private svgContainer: d3.Selection<HTMLDivElement, unknown, null, undefined>;
    private svg: d3.Selection<SVGSVGElement, unknown, null, undefined>;

    private allData: DataPoint[] = [];
    private activeFilter: FilterKey = "ALL";

    constructor(options: VisualConstructorOptions) {
        this.target = options.element;
        this.host = options.host;

        this.root = d3.select(this.target)
            .append("div")
            .classed("visual-container", true);

        // Filter button bar
        this.filterBar = this.root
            .append("div")
            .classed("filter-bar", true);

        // SVG wrapper
        this.svgContainer = this.root
            .append("div")
            .classed("chart-area", true);

        this.svg = this.svgContainer
            .append("svg");
    }

    // ── public API ──────────────────────────────────────────

    public update(options: VisualUpdateOptions): void {
        this.settings = VisualSettings.parse<VisualSettings>(options.dataViews[0]);
        const dataView: DataView = options.dataViews[0];

        if (
            !dataView ||
            !dataView.categorical ||
            !dataView.categorical.categories ||
            !dataView.categorical.values
        ) {
            this.showEmpty();
            return;
        }

        // Parse data
        const cats = dataView.categorical.categories[0].values;
        const vals = dataView.categorical.values[0].values;

        this.allData = cats.map((c, i) => ({
            date: new Date(c as string),
            value: +(vals[i] ?? 0),
        })).filter(d => !isNaN(d.date.getTime()))
          .sort((a, b) => a.date.getTime() - b.date.getTime());

        if (this.allData.length === 0) {
            this.showEmpty();
            return;
        }

        this.renderFilters();
        this.renderChart(options.viewport.width, options.viewport.height);
    }

    public destroy(): void {
        // cleanup handled by Power BI
    }

    // ── filter logic ────────────────────────────────────────

    private filterData(): DataPoint[] {
        if (this.activeFilter === "ALL" || this.allData.length === 0) {
            return this.allData;
        }

        const maxDate = this.allData[this.allData.length - 1].date;
        let cutoff: Date;

        switch (this.activeFilter) {
            case "YTD":
                cutoff = new Date(maxDate.getFullYear(), 0, 1);
                break;
            case "L12M":
                cutoff = new Date(maxDate);
                cutoff.setMonth(cutoff.getMonth() - 12);
                break;
            case "L6M":
                cutoff = new Date(maxDate);
                cutoff.setMonth(cutoff.getMonth() - 6);
                break;
            case "L3M":
                cutoff = new Date(maxDate);
                cutoff.setMonth(cutoff.getMonth() - 3);
                break;
            case "L1M":
                cutoff = new Date(maxDate);
                cutoff.setMonth(cutoff.getMonth() - 1);
                break;
            default:
                return this.allData;
        }

        return this.allData.filter(d => d.date >= cutoff);
    }

    // ── render helpers ──────────────────────────────────────

    private renderFilters(): void {
        this.filterBar.selectAll("*").remove();

        const self = this;

        this.filterBar
            .selectAll("button")
            .data(FILTERS)
            .enter()
            .append("button")
            .classed("filter-btn", true)
            .classed("active", d => d.key === this.activeFilter)
            .text(d => d.label)
            .on("click", function (_event: MouseEvent, d: FilterDef) {
                self.activeFilter = d.key;
                // Update active class
                self.filterBar.selectAll("button").classed("active", false);
                d3.select(this).classed("active", true);
                // Re-render chart at current size
                const rect = (self.svgContainer.node() as HTMLDivElement).getBoundingClientRect();
                self.renderChart(
                    rect.width || 400,
                    rect.height ? rect.height + 36 : 300
                );
            });
    }

    private renderChart(viewportW: number, viewportH: number): void {
        const data = this.filterData();
        if (data.length === 0) {
            this.showEmpty();
            return;
        }

        const lineColor = this.settings.lineSettings.lineColor;
        const lineThickness = this.settings.lineSettings.lineThickness;
        const showArea = this.settings.lineSettings.showArea;
        const showDots = this.settings.lineSettings.showDots;

        const margin = { top: 16, right: 20, bottom: 40, left: 55 };
        const filterBarH = 36;
        const width = Math.max(viewportW - margin.left - margin.right, 80);
        const height = Math.max(viewportH - filterBarH - margin.top - margin.bottom, 60);

        this.svg
            .attr("width", width + margin.left + margin.right)
            .attr("height", height + margin.top + margin.bottom);

        this.svg.selectAll("*").remove();

        const g = this.svg
            .append("g")
            .attr("transform", `translate(${margin.left},${margin.top})`);

        // Scales
        const xScale = d3.scaleTime()
            .domain(d3.extent(data, d => d.date) as [Date, Date])
            .range([0, width]);

        const yExtent = d3.extent(data, d => d.value) as [number, number];
        const yPad = (yExtent[1] - yExtent[0]) * 0.1 || 1;
        const yScale = d3.scaleLinear()
            .domain([Math.min(0, yExtent[0] - yPad), yExtent[1] + yPad])
            .nice()
            .range([height, 0]);

        // Gridlines
        g.append("g")
            .classed("grid", true)
            .call(
                d3.axisLeft(yScale)
                    .tickSize(-width)
                    .tickFormat(() => "")
            );

        // Axes
        const tickCount = Math.max(Math.floor(width / 90), 2);
        g.append("g")
            .classed("axis x-axis", true)
            .attr("transform", `translate(0,${height})`)
            .call(
                d3.axisBottom(xScale)
                    .ticks(tickCount)
                    .tickSizeOuter(0)
            );

        g.append("g")
            .classed("axis y-axis", true)
            .call(d3.axisLeft(yScale).ticks(6).tickSizeOuter(0));

        // Area
        if (showArea) {
            const area = d3.area<DataPoint>()
                .x(d => xScale(d.date))
                .y0(yScale(0))
                .y1(d => yScale(d.value))
                .curve(d3.curveMonotoneX);

            g.append("path")
                .datum(data)
                .classed("area-fill", true)
                .attr("d", area)
                .attr("fill", lineColor)
                .attr("fill-opacity", 0.12);
        }

        // Line
        const line = d3.line<DataPoint>()
            .x(d => xScale(d.date))
            .y(d => yScale(d.value))
            .curve(d3.curveMonotoneX);

        g.append("path")
            .datum(data)
            .classed("line-path", true)
            .attr("d", line)
            .attr("fill", "none")
            .attr("stroke", lineColor)
            .attr("stroke-width", lineThickness);

        // Dots
        if (showDots) {
            g.selectAll(".dot")
                .data(data)
                .enter()
                .append("circle")
                .classed("dot", true)
                .attr("cx", d => xScale(d.date))
                .attr("cy", d => yScale(d.value))
                .attr("r", Math.min(lineThickness + 1.5, 5))
                .attr("fill", lineColor)
                .attr("stroke", "#fff")
                .attr("stroke-width", 1.2);
        }

        // Tooltip overlay
        this.addTooltipOverlay(g, data, xScale, yScale, width, height, lineColor);
    }

    /** Invisible overlay + crosshair for hover tooltip */
    private addTooltipOverlay(
        g: d3.Selection<SVGGElement, unknown, null, undefined>,
        data: DataPoint[],
        xScale: d3.ScaleTime<number, number>,
        yScale: d3.ScaleLinear<number, number>,
        width: number,
        height: number,
        color: string
    ): void {
        const focusLine = g.append("line")
            .classed("focus-line", true)
            .attr("y1", 0).attr("y2", height)
            .attr("stroke", "#888").attr("stroke-dasharray", "3,3")
            .style("opacity", 0);

        const focusDot = g.append("circle")
            .classed("focus-dot", true)
            .attr("r", 4.5)
            .attr("fill", color)
            .attr("stroke", "#fff")
            .attr("stroke-width", 2)
            .style("opacity", 0);

        const tooltipBox = g.append("g").classed("tip-group", true).style("opacity", 0);
        const tipRect = tooltipBox.append("rect")
            .attr("rx", 4).attr("ry", 4)
            .attr("fill", "#333").attr("fill-opacity", 0.88);
        const tipText = tooltipBox.append("text")
            .attr("fill", "#fff").attr("font-size", "11px").attr("text-anchor", "middle");

        const bisect = d3.bisector<DataPoint, Date>(d => d.date).left;

        g.append("rect")
            .attr("width", width)
            .attr("height", height)
            .attr("fill", "none")
            .attr("pointer-events", "all")
            .on("mousemove", (event: MouseEvent) => {
                const [mx] = d3.pointer(event);
                const x0 = xScale.invert(mx);
                let idx = bisect(data, x0, 1);
                if (idx >= data.length) idx = data.length - 1;
                const d0 = data[idx - 1];
                const d1 = data[idx];
                const d = (d0 && d1)
                    ? (+x0 - +d0.date > +d1.date - +x0 ? d1 : d0)
                    : (d1 || d0);

                if (!d) return;
                const cx = xScale(d.date);
                const cy = yScale(d.value);

                focusLine.attr("x1", cx).attr("x2", cx).style("opacity", 1);
                focusDot.attr("cx", cx).attr("cy", cy).style("opacity", 1);

                const fmt = d3.timeFormat("%b %d, %Y");
                const label = `${fmt(d.date)}  —  ${d3.format(",.2f")(d.value)}`;
                tipText.text(label);

                const bbox = (tipText.node() as SVGTextElement).getBBox();
                const pw = bbox.width + 14;
                const ph = bbox.height + 8;

                let tx = cx;
                if (tx - pw / 2 < 0) tx = pw / 2 + 2;
                if (tx + pw / 2 > width) tx = width - pw / 2 - 2;

                tipRect
                    .attr("x", -pw / 2)
                    .attr("y", -ph)
                    .attr("width", pw)
                    .attr("height", ph);
                tipText.attr("y", -ph / 2 + 4);

                tooltipBox.attr("transform", `translate(${tx},${cy - 12})`).style("opacity", 1);
            })
            .on("mouseleave", () => {
                focusLine.style("opacity", 0);
                focusDot.style("opacity", 0);
                tooltipBox.style("opacity", 0);
            });
    }

    private showEmpty(): void {
        this.svg.selectAll("*").remove();
        this.filterBar.selectAll("*").remove();

        this.svg.attr("width", 200).attr("height", 60);
        this.svg.append("text")
            .attr("x", 100).attr("y", 35)
            .attr("text-anchor", "middle")
            .attr("fill", "#999")
            .attr("font-size", "13px")
            .text("Drop a date field and a measure");
    }
}
