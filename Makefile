dev: 
	cp .env.dev .env.local
	docker-compose -f docker-compose-dev.yaml up -d --build
	rm .env.local
prod:
	cp .env.prod .env.local
	docker-compose -f docker-compose-prod.yaml up -d --build
	rm .env.local

encrypt-dev:
	ekon encrypt .env.dev --public-key=public.pem --out=.env.dev.ekon --key=007

decrypt-dev:
	ekon decrypt .env.dev.ekon --private-key=private.pem --out=.env.dev --key=007

encrypt-prod:
	ekon encrypt .env.prod --public-key=public.pem --out=.env.prod.ekon --key=007

decrypt-prod:
	ekon decrypt .env.prod.ekon --private-key=private.pem --out=.env.prod --key=007