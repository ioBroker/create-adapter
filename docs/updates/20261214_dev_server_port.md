# Fix the dev-server admin port

Adapters created with the adapter creator 3.0.0 to 4.1.0 and dev-server (global or local installation) were set up without asking for the admin port of dev-server. The creator ran `dev-server setup --adminPort undefined`, and the README contains `http://localhost:undefined/`.

## README.md

Replace the undefined port with the port of your dev-server profile (default: 8081):

```diff
-The ioBroker.admin interface will then be available at http://localhost:undefined/
+The ioBroker.admin interface will then be available at http://localhost:8081/
```

## dev-server

If `dev-server run` or `dev-server watch` does not show the admin interface, set up the profile again with a valid port. `--force` deletes the data of the existing dev-server profile:

```bash
dev-server setup --adminPort 8081 --force
```

With a local installation of dev-server, prefix the command with `npx`.
