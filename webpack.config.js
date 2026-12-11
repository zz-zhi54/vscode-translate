const path = require('path');

module.exports = {
    target: 'node',
    entry: './src/extension.ts',
    output: {
        path: path.resolve(__dirname, 'dist'),
        filename: 'extension.js',
        libraryTarget: 'commonjs2',
        clean: true,
    },
    devtool: 'source-map',
    externals: { vscode: 'commonjs vscode' },
    resolve: { extensions: ['.ts', '...'] },
    module: {
        rules: [
            { test: /\.ts$/, exclude: /node_modules/, loader: 'ts-loader' },
            {
                include: path.dirname(require.resolve('bing-translate-api')),
                resolve: {
                    alias: {
                        got$: path.resolve(
                            __dirname,
                            'src/translation/providers/bingHttp.ts',
                        ),
                    },
                },
            },
        ],
    },
};
