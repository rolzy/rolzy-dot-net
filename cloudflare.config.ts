import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from '@astrojs/cloudflare/entrypoints/server' with { type: 'cf-worker' };

export default defineConfig({
	worker: {
		name: "rolzy-dot-net",
		compatibilityDate: "2026-12-17",
		compatibilityFlags: ['global_fetch_strictly_public'],
		entrypoint,
		env: {
			ASSETS: bindings.assets(),
			DB: bindings.d1({
				id: '2013f62d-aad5-4be1-aac2-f4f344a9a26d',
				name: 'rolzy-comments',
				dev: { remote: true },
			}),
			EMAIL: bindings.sendEmail({
				allowedSenderAddresses: ['comments@rolzy.net'],
			}),
			TURNSTILE_SECRET_KEY: bindings.secret(),
			NOTIFY_EMAIL: bindings.secret(),
		},
		observability: {
			enabled: true,
		},
	},
});
