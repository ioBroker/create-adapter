import type { TemplateFunction } from "../../src/lib/createAdapter";
import { hasVisWidgets } from "../../src/lib/visWidgets";

const templateFunction: TemplateFunction = answers => {
	if (!hasVisWidgets(answers)) {
		return;
	}

	const title = answers.title || answers.adapterName;

	// Only used by the development server (npm run start), it is not part of the built widget set
	const template = `
<!doctype html>
<html lang="en">
	<head>
		<meta charset="UTF-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1.0" />
		<title>${title} widgets</title>
		<script type="text/javascript" src="_socket/info.js"></script>
		<script>
			var script = document.createElement("script");
			window.registerSocketOnLoad = function (cb) {
				window.socketLoadedHandler = cb;
			};
			script.onload = function () {
				typeof window.socketLoadedHandler === "function" && window.socketLoadedHandler();
			};
			script.src = window.location.protocol + "//" + window.location.hostname + ":8082/lib/js/socket.io.js";
			document.head.appendChild(script);
		</script>
	</head>
	<body>
		<div id="root"></div>
	</body>
</html>`;
	return template.trim();
};
export = templateFunction;
