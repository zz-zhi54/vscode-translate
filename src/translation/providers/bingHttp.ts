import got from 'got';

// Bing explicitly requests HTTP/2. Use Node's HTTPS transport so VS Code
// applies its proxy resolution to both the session and translation requests.
export = got.extend({
    hooks: {
        init: [
            (options) => {
                options.http2 = false;
            },
        ],
    },
});
