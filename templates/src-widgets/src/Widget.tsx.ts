import type { TemplateFunction } from "../../../src/lib/createAdapter";
import { getIconName } from "../../../src/lib/core/questions";
import { formatGuiSource } from "../../../src/lib/guiProjects";
import { getVisWidgetNames, hasVisWidgets } from "../../../src/lib/visWidgets";

const templateFunction: TemplateFunction = async answers => {
	if (!hasVisWidgets(answers)) {
		return;
	}

	const { component, id } = getVisWidgetNames(answers);
	const adapterName = answers.adapterName;
	// The images in src-widgets/public/img are copied to widgets/<adapterName>/img
	const icon = `widgets/${adapterName}/img/${getIconName(answers)}`;

	const template = `
import React from "react";
import { Card, CardContent } from "@mui/material";

import type { RxRenderWidgetProps, RxWidgetInfo, VisRxWidgetState } from "@iobroker/types-vis-2";
import type VisRxWidget from "@iobroker/types-vis-2/visRxWidget";

/** The widget attributes, as defined in getWidgetInfo() */
interface ${component}RxData {
	oid: string;
}

/** Extend the state if the widget needs its own state values (initialize them in the constructor) */
type ${component}State = VisRxWidgetState;

// A widget needs at least these methods:
// - getWidgetInfo (static and instance) - to define the widget properties
// - renderWidgetBody - to render the widget
// - getI18nPrefix - only if you use translations, the prefix is added automatically
export default class ${component} extends (window.visRxWidget as typeof VisRxWidget)<${component}RxData, ${component}State> {
	// Set by vis-2 when the widget set is loaded
	static adapter: string;

	static getWidgetInfo(): RxWidgetInfo {
		return {
			id: "${id}",
			visSet: "${adapterName}",
			visSetIcon: "${icon}",
			visSetLabel: "set_label", // Translated label of the widget set (only needed in one widget of a set)
			visSetColor: "#cf00ff", // Color of the widget set (only needed in one widget of a set)
			visName: "${component}", // Name of the widget
			visPrev: "${icon}", // Preview of the widget in the palette, replace it with a picture of the widget
			visDefaultStyle: {
				// Size of a new widget
				width: 200,
				height: 80,
			},
			visAttrs: [
				{
					name: "common", // group name
					fields: [
						{
							name: "oid", // name in data structure
							type: "id",
							label: "oid", // translated field label
						},
					],
				},
				// All possible field types: https://github.com/ioBroker/ioBroker.vis-2/blob/master/packages/iobroker.vis-2/src-vis/src/Attributes/Widget/SCHEMA.md
			],
		};
	}

	// Do not delete this method. It is used by vis-2 to read the widget configuration.
	// eslint-disable-next-line class-methods-use-this
	getWidgetInfo(): RxWidgetInfo {
		return ${component}.getWidgetInfo();
	}

	// "prefix" is true in translations.ts, so the adapter name and "_" are used
	static getI18nPrefix(): string {
		return \`\${${component}.adapter}_\`;
	}

	// The widget has 3 important states:
	// 1. this.state.values - all state values used in the widget (automatically collected from the widget info),
	//    e.g. this.state.values[\`\${this.state.rxData.oid}.val\`] is the value of the state with the ID this.state.rxData.oid
	// 2. this.state.rxData - the widget data with replaced bindings. E.g. if this.state.data.oid is "{system.adapter.admin.0.alive}",
	//    this.state.rxData.oid contains the value of "system.adapter.admin.0.alive"
	// 3. this.state.rxStyle - the widget styles with replaced bindings

	// Called every time when rxData changed, can be deleted if not used
	// eslint-disable-next-line class-methods-use-this
	onRxDataChanged(): void {}

	// Called every time when rxStyle changed, can be deleted if not used
	// eslint-disable-next-line class-methods-use-this
	onRxStyleChanged(): void {}

	// Called every time when a used state changed, the values are also in this.state.values. Can be deleted if not used
	// eslint-disable-next-line class-methods-use-this
	onStateUpdated(_id: string, _state: ioBroker.State | null | undefined): void {}

	renderWidgetBody(props: RxRenderWidgetProps): React.JSX.Element {
		// Required: renders the frame of the widget
		super.renderWidgetBody(props);

		const value = this.state.rxData.oid ? this.state.values[\`\${this.state.rxData.oid}.val\`] : undefined;

		return (
			<Card style={{ width: "100%", height: "100%" }}>
				<CardContent>
					{${component}.t("value")}: {value === undefined || value === null ? "-" : String(value)}
				</CardContent>
			</Card>
		);
	}
}
`;
	return formatGuiSource(template, answers, "tsx");
};
templateFunction.customPath = answers => `src-widgets/src/${getVisWidgetNames(answers).component}.tsx`;
// Formatted with the Prettier options of the widget set
templateFunction.noReformat = true;
export = templateFunction;
