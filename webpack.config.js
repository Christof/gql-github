const path = require("path");
const webpack = require("webpack");
const DashboardPlugin = require("webpack-dashboard/plugin");
const HtmlWebpackPlugin = require("html-webpack-plugin");

module.exports = function (env = {}) {
  console.log({ env });
  const isBuild = !!env.build;
  const isDev = !env.build;
  const isSourceMap = !!env.sourceMap || isDev;
  const plugins = [
    new HtmlWebpackPlugin({ title: "Stats", template: "./src/index.html" }),
    new webpack.ProvidePlugin({ Buffer: ["buffer", "Buffer"] })
  ];
  if (env.dashboard) {
    plugins.push(new DashboardPlugin());
  }
  return {
    entry: "./src/index.tsx",
    output: {
      filename: "[name].js",
      chunkFilename: "[name].chunk.js",
      path: __dirname + "/dist"
    },
    plugins,

    optimization: { splitChunks: { chunks: "all" } },

    // Enable sourcemaps for debugging webpack's output.
    devtool: "source-map",

    resolve: {
      // Add '.ts' and '.tsx' as resolvable extensions.
      extensions: [".ts", ".tsx", ".js", ".json"],
      modules: ["node_modules"],
      fallback: {
        assert: require.resolve("assert/"),
        buffer: require.resolve("buffer/"),
        fs: false,
        path: require.resolve("path-browserify")
      }
    },

    module: {
      rules: [
        // All files with a '.ts' or '.tsx' extension will be handled by 'ts-loader'.
        {
          test: /\.tsx?$/,
          loader: "ts-loader",
          exclude: [/node_modules/, /__test__/]
        },

        // All output '.js' files will have any sourcemaps re-processed by 'source-map-loader'.
        {
          enforce: "pre",
          test: /\.js$/,
          loader: "source-map-loader",
          exclude: [/node_modules/, /__test__/]
        }
      ]
    },

    devServer: {
      port: 3000,
      historyApiFallback: true
    }
  };
};
