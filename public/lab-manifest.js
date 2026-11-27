// Public artifacts pinned to the Pyodide 0.27.7 release and its package lock.
export const distribution = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
export const coreFiles = {
  "pyodide.js": "b4cb23a53aba19c221659b9fb40a2f18281d685691dc06647fb0afd0681baf98",
  "pyodide.asm.js": "6b4c90de5b7172873f04f21884d0e9d2274e305fe32116558fe3e4fbe3618d51",
  "pyodide.asm.wasm": "a50dd1843f805a0b7c45b61037ee0d7b26dfe85efe0e18ef95a34ad24e401f5f",
  "pyodide-lock.json": "9c45b916001a750f4102fc287494f3eab215909c7535c626a20db80fd6333e2c",
  "python_stdlib.zip": "16611534726e5d8ac2bd8f926410b2dcb8d6f49aa24913463533b457a2115c16"
};
export const packages = {
  "sympy": {
    "file": "sympy-1.13.3-py3-none-any.whl",
    "sha256": "f36c07ec53e3992f8d02ea833e4e277c51138791f07b508677dd37ef5c2965dd",
    "depends": [
      "mpmath"
    ]
  },
  "mpmath": {
    "file": "mpmath-1.3.0-py3-none-any.whl",
    "sha256": "5c8b3c27ea61c54b90c56a5adf9ddb07d7c3591b80e9f83d4f03009bba6f5ac5",
    "depends": []
  },
  "scipy": {
    "file": "scipy-1.14.1-cp312-cp312-pyodide_2024_0_wasm32.whl",
    "sha256": "997c50a61564a8ce6a56ea98a42e7f4427e5eb98475a73233e83df6a184f415c",
    "depends": [
      "numpy",
      "openblas"
    ]
  },
  "numpy": {
    "file": "numpy-2.0.2-cp312-cp312-pyodide_2024_0_wasm32.whl",
    "sha256": "ebb61241d962b98b21597d7ce43b67668a6d5bab3acec4fbe958657320d7cd08",
    "depends": []
  },
  "openblas": {
    "file": "openblas-0.3.26.zip",
    "sha256": "787ea9a8a5cd160204388d03324b3b7ce5c9aea14b5680cec987f837e76c5198",
    "depends": []
  },
  "matplotlib": {
    "file": "matplotlib-3.8.4-cp312-cp312-pyodide_2024_0_wasm32.whl",
    "sha256": "50d4641b32e84ecb0a2c271728d4be73b1e0a0f5f29aa7dd6ea280f888b91340",
    "depends": [
      "contourpy",
      "cycler",
      "fonttools",
      "kiwisolver",
      "numpy",
      "packaging",
      "pillow",
      "pyparsing",
      "python-dateutil",
      "pytz",
      "matplotlib-pyodide"
    ]
  },
  "contourpy": {
    "file": "contourpy-1.3.0-cp312-cp312-pyodide_2024_0_wasm32.whl",
    "sha256": "f6ca0437a039c40691be53ff5bd3c9774868add8d5c2d032167495c6ff1f1c4b",
    "depends": [
      "numpy"
    ]
  },
  "cycler": {
    "file": "cycler-0.12.1-py3-none-any.whl",
    "sha256": "e33687b4269fe3eda13c2d38006f9a5daa602c95f5c4f8d0576aff0717d001a6",
    "depends": [
      "six"
    ]
  },
  "six": {
    "file": "six-1.16.0-py2.py3-none-any.whl",
    "sha256": "f61235bc3a15086f0369585e5071ae9ba0bd244a111d12b37f683862e6850c0a",
    "depends": []
  },
  "fonttools": {
    "file": "fonttools-4.51.0-py3-none-any.whl",
    "sha256": "0c9a46b9246333de02d0fe02c0580840d7136744121f256a870218ed7482b607",
    "depends": []
  },
  "kiwisolver": {
    "file": "kiwisolver-1.4.5-cp312-cp312-pyodide_2024_0_wasm32.whl",
    "sha256": "d7652d88b3390d9d1d0175d6c79da675b42bac2cd748cc9b5766a3235da4b762",
    "depends": []
  },
  "packaging": {
    "file": "packaging-24.2-py3-none-any.whl",
    "sha256": "fbf6a5ace596eb8e28fe0089ecfc0bca2eb3930563e9ca06acb98ea5302b99f7",
    "depends": []
  },
  "pillow": {
    "file": "pillow-10.2.0-cp312-cp312-pyodide_2024_0_wasm32.whl",
    "sha256": "43eab147a9355385a99eeac18fb577d4af2fe4bd0bbd23d3ba3ddb92e72c2815",
    "depends": []
  },
  "pyparsing": {
    "file": "pyparsing-3.1.2-py3-none-any.whl",
    "sha256": "9070866557845375d8180e9236021fdecb2b93be75a7c8de48841f1465133a60",
    "depends": []
  },
  "python-dateutil": {
    "file": "python_dateutil-2.9.0.post0-py2.py3-none-any.whl",
    "sha256": "02811ea3714f6697d639c07dc5ec63f5774dc7a688e4e1cbbe9beb2f33c3e6c9",
    "depends": [
      "six"
    ]
  },
  "pytz": {
    "file": "pytz-2024.1-py2.py3-none-any.whl",
    "sha256": "fcfc168155da8d19057b17bee735fef71dc3a39f1dccd83514e16ecc6abaddc4",
    "depends": []
  },
  "matplotlib-pyodide": {
    "file": "matplotlib_pyodide-0.2.3-py3-none-any.whl",
    "sha256": "070d6244e7ae44f8753d3a78cf5c30f93c8d781e620991af848dcfd44112839f",
    "depends": []
  }
};
