/* Kinema 範例場景：demo 與測試共用。每一個都是操作者（Sonnet／Opus）會寫出來的那種 JSON。 */
window.KinemaExamples = [
 {
  "id": "collision",
  "subject": "physics",
  "name": "火車撞台車（完全非彈性碰撞）",
  "spec": {
   "title": "完全非彈性碰撞：火車撞上台車",
   "actors": [
    {
     "id": "g",
     "type": "ground"
    },
    {
     "id": "t",
     "type": "train",
     "at": [
      -5,
      0
     ],
     "mass": 4,
     "label": "$m_1=4\\,\\text{kg}$",
     "cars": 1
    },
    {
     "id": "c",
     "type": "cart",
     "at": [
      2,
      0
     ],
     "mass": 2,
     "color": "gold",
     "label": "$m_2$"
    },
    {
     "id": "v1",
     "type": "vector",
     "on": "t",
     "from": "t",
     "dir": 0,
     "len": 1.5,
     "label": "$v_1$",
     "show": false
    },
    {
     "id": "n1",
     "type": "text",
     "text": "**動量守恆**"
    },
    {
     "id": "f1",
     "type": "formula",
     "tex": "m_1v_1=(m_1+m_2)\\,v'"
    },
    {
     "id": "ro",
     "type": "readout",
     "text": "火車 v = {} m/s",
     "watch": "t.vx"
    }
   ],
   "steps": [
    {
     "caption": "火車以 3 m/s 前進，台車靜止",
     "do": [
      {
       "show": "v1"
      }
     ]
    },
    {
     "caption": "撞上後黏在一起",
     "do": [
      {
       "hide": "v1"
      },
      {
       "collide": [
        "t",
        "c"
       ],
       "v": [
        3,
        0
       ],
       "e": 0,
       "after": 1.6
      }
     ]
    },
    {
     "caption": "共同速度 $v'=\\frac{4\\times 3}{4+2}=2$ m/s",
     "do": [
      {
       "highlight": "f1"
      }
     ]
    }
   ]
  }
 },
 {
  "id": "mechanics",
  "subject": "physics",
  "name": "斜面、彈簧、單擺、拋體",
  "spec": {
   "title": "斜面、彈簧、單擺、拋體",
   "actors": [
    {
     "id": "g",
     "type": "ground"
    },
    {
     "id": "inc",
     "type": "incline",
     "at": [
      -5,
      0
     ],
     "w": 4,
     "angle": 30
    },
    {
     "id": "b",
     "type": "block",
     "on": "inc",
     "s": 3.2,
     "w": 0.8,
     "h": 0.6,
     "mass": 2
    },
    {
     "id": "N",
     "type": "vector",
     "on": "b",
     "dir": 120,
     "len": 1.1,
     "label": "$N$",
     "color": "green"
    },
    {
     "id": "mg",
     "type": "vector",
     "on": "b",
     "dir": -90,
     "len": 1.3,
     "label": "$mg$",
     "color": "red"
    },
    {
     "id": "w",
     "type": "wall",
     "at": [
      -1.5,
      0
     ],
     "h": 1.6
    },
    {
     "id": "m",
     "type": "block",
     "at": [
      1,
      0
     ],
     "w": 0.9,
     "h": 0.9,
     "text": "m",
     "color": "blue"
    },
    {
     "id": "sp",
     "type": "spring",
     "from": "w",
     "to": "m.l",
     "label": "$k$"
    },
    {
     "id": "pd",
     "type": "pendulum",
     "at": [
      4.5,
      3.4
     ],
     "length": 2.4,
     "label": "$\\ell$"
    },
    {
     "id": "ball",
     "type": "ball",
     "at": [
      2.5,
      0.25
     ],
     "r": 0.25
    }
   ],
   "steps": [
    {
     "do": [
      {
       "slide": "b",
       "to": 0.6
      },
      {
       "oscillate": "m",
       "amp": 0.9,
       "period": 1.2,
       "cycles": 2
      },
      {
       "swing": "pd",
       "amp": 30,
       "cycles": 1.5
      },
      {
       "launch": "ball",
       "speed": 7,
       "angle": 60
      }
     ]
    }
   ]
  }
 },
 {
  "id": "elastic",
  "subject": "physics",
  "name": "彈性碰撞與受力",
  "spec": {
   "title": "彈性碰撞：速度交換",
   "actors": [
    {
     "id": "g",
     "type": "ground"
    },
    {
     "id": "a",
     "type": "cart",
     "at": [
      -3.5,
      0
     ],
     "mass": 1,
     "label": "A"
    },
    {
     "id": "b",
     "type": "cart",
     "at": [
      1.2,
      0
     ],
     "mass": 1,
     "color": "gold",
     "label": "B"
    },
    {
     "id": "va",
     "type": "readout",
     "text": "$v_A$ = {} m/s",
     "watch": "a.vx"
    },
    {
     "id": "vb",
     "type": "readout",
     "text": "$v_B$ = {} m/s",
     "watch": "b.vx"
    },
    {
     "id": "f",
     "type": "formula",
     "tex": "m_Av_A+m_Bv_B=m_Av_A'+m_Bv_B'",
     "show": false
    }
   ],
   "steps": [
    {
     "caption": "質量相同的兩台車，A 以 2.5 m/s 撞靜止的 B",
     "do": [
      {
       "collide": [
        "a",
        "b"
       ],
       "v": [
        2.5,
        0
       ],
       "e": 1,
       "after": 1.4
      }
     ]
    },
    {
     "caption": "彈性碰撞後速度互換：A 停下，B 帶走全部速度",
     "do": [
      {
       "show": "f"
      },
      {
       "highlight": "b"
      }
     ]
    }
   ]
  }
 },
 {
  "id": "derivative",
  "subject": "calculus",
  "name": "導數＝割線的極限、黎曼和",
  "spec": {
   "title": "導數＝割線斜率的極限",
   "actors": [
    {
     "id": "ax",
     "type": "axes",
     "x": [
      -1,
      4
     ],
     "y": [
      -1,
      9
     ]
    },
    {
     "id": "f",
     "type": "plot",
     "fn": "x^2",
     "label": "$y=x^2$"
    },
    {
     "id": "sec",
     "type": "secant",
     "a": 1,
     "h": 1.5,
     "show": false
    },
    {
     "id": "P",
     "type": "point",
     "a": 1,
     "label": "P",
     "guides": true
    },
    {
     "id": "rm",
     "type": "riemann",
     "from": 0,
     "to": 2.5,
     "n": 4,
     "show": false
    },
    {
     "id": "n1",
     "type": "text",
     "text": "割線斜率"
    },
    {
     "id": "f1",
     "type": "formula",
     "tex": "\\frac{f(a+h)-f(a)}{h}"
    },
    {
     "id": "ro",
     "type": "readout",
     "text": "斜率 = {}",
     "watch": "sec.m",
     "digits": 2
    },
    {
     "id": "f2",
     "type": "formula",
     "tex": "f'(a)=\\lim_{h\\to 0}\\frac{f(a+h)-f(a)}{h}",
     "show": false
    }
   ],
   "steps": [
    {
     "caption": "先畫一條通過 P 的割線",
     "do": [
      {
       "show": "sec"
      }
     ]
    },
    {
     "caption": "讓 h 越來越小，割線就變成切線",
     "do": [
      {
       "set": "sec",
       "h": 0.01,
       "dur": 2.5
      },
      {
       "show": "f2",
       "delay": 1.5
      }
     ]
    },
    {
     "caption": "面積：把區間切成長方形",
     "do": [
      {
       "hide": "sec"
      },
      {
       "show": "rm"
      }
     ]
    },
    {
     "caption": "切得越細，越接近真正的面積",
     "do": [
      {
       "set": "rm",
       "n": 40,
       "dur": 2.5
      }
     ]
    }
   ]
  }
 },
 {
  "id": "integral",
  "subject": "calculus",
  "name": "定積分＝面積",
  "spec": {
   "title": "定積分就是曲線下的面積",
   "actors": [
    {
     "id": "ax",
     "type": "axes",
     "x": [
      0,
      7
     ],
     "y": [
      -1.5,
      1.5
     ]
    },
    {
     "id": "f",
     "type": "plot",
     "fn": "sin(x)",
     "label": "$y=\\sin x$"
    },
    {
     "id": "ar",
     "type": "area",
     "from": 0,
     "to": 0.01,
     "show": false
    },
    {
     "id": "P",
     "type": "point",
     "a": 0,
     "label": "$x$",
     "show": false
    },
    {
     "id": "t1",
     "type": "formula",
     "tex": "\\int_0^{x}\\sin t\\,dt"
    },
    {
     "id": "ro",
     "type": "readout",
     "text": "面積 = {}",
     "watch": "ar.val",
     "digits": 2
    }
   ],
   "steps": [
    {
     "caption": "從 0 開始累積面積",
     "do": [
      {
       "show": [
        "ar",
        "P"
       ]
      },
      {
       "set": "ar",
       "to": 3.1416,
       "dur": 3
      },
      {
       "set": "P",
       "a": 3.1416,
       "dur": 3
      }
     ]
    },
    {
     "caption": "超過 $\\pi$ 以後曲線在 x 軸下方，面積變成負的，總和開始減少",
     "do": [
      {
       "set": "ar",
       "to": 6.2832,
       "dur": 3
      },
      {
       "set": "P",
       "a": 6.2832,
       "dur": 3
      }
     ]
    }
   ]
  }
 },
 {
  "id": "circuit",
  "subject": "logic",
  "name": "邏輯電路與真值表",
  "spec": {
   "title": "$F = AB + \\overline{C}$ 的電路",
   "actors": [
    {
     "id": "c",
     "type": "circuit",
     "inputs": [
      "A",
      "B",
      "C"
     ],
     "gates": [
      {
       "id": "g1",
       "kind": "and",
       "in": [
        "A",
        "B"
       ]
      },
      {
       "id": "n1",
       "kind": "not",
       "in": [
        "C"
       ]
      },
      {
       "id": "g2",
       "kind": "or",
       "in": [
        "g1",
        "n1"
       ]
      },
      {
       "id": "g3",
       "kind": "xor",
       "in": [
        "g2",
        "A"
       ]
      },
      {
       "id": "g4",
       "kind": "nand",
       "in": [
        "g3",
        "C",
        "B"
       ]
      }
     ],
     "outputs": {
      "F": "g2",
      "G": "g4"
     },
     "values": {
      "C": 1
     }
    },
    {
     "id": "tt",
     "type": "truthtable",
     "vars": [
      "A",
      "B",
      "C"
     ],
     "outputs": {
      "F": "AB + C'"
     },
     "in": "side"
    }
   ],
   "steps": [
    {
     "caption": "A=1、B=1：AND 輸出 1，F 變成 1",
     "do": [
      {
       "signal": "c",
       "set": {
        "A": 1,
        "B": 1
       }
      },
      {
       "set": "tt",
       "hl": 7
      }
     ]
    }
   ]
  }
 },
 {
  "id": "kmap",
  "subject": "logic",
  "name": "卡諾圖與時序圖",
  "spec": {
   "title": "卡諾圖化簡與時序圖",
   "actors": [
    {
     "id": "k",
     "type": "kmap",
     "vars": [
      "A",
      "B",
      "C",
      "D"
     ],
     "ones": [
      0,
      2,
      5,
      7,
      8,
      10,
      13,
      15
     ],
     "dc": [
      1
     ],
     "groups": [
      {
       "cells": [
        0,
        2,
        8,
        10
       ]
      },
      {
       "cells": [
        5,
        7,
        13,
        15
       ]
      }
     ]
    },
    {
     "id": "w",
     "type": "waveform",
     "signals": [
      {
       "name": "CLK",
       "wave": "0101010101"
      },
      {
       "name": "D",
       "wave": "0011110000"
      },
      {
       "name": "Q",
       "wave": "0001111100"
      }
     ]
    },
    {
     "id": "gs",
     "type": "gate",
     "kind": "xnor",
     "in": "side"
    },
    {
     "id": "f",
     "type": "formula",
     "tex": "F=\\overline{B}\\,\\overline{D}+BD",
     "in": "side",
     "show": false
    }
   ],
   "steps": [
    {
     "caption": "四個角可以圈在一起",
     "do": [
      {
       "set": "k",
       "g": 1
      }
     ]
    },
    {
     "caption": "中間四格是第二組",
     "do": [
      {
       "set": "k",
       "g": 2
      },
      {
       "show": "f"
      },
      {
       "set": "w",
       "cursor": 4
      }
     ]
    }
   ]
  }
 },
 {
  "id": "sorting",
  "subject": "cs",
  "name": "排序、堆疊、樹、位元",
  "spec": {
   "title": "氣泡排序＋堆疊＋二元搜尋樹",
   "actors": [
    {
     "id": "a",
     "type": "array",
     "values": [
      5,
      2,
      9,
      1,
      7
     ],
     "name": "arr"
    },
    {
     "id": "t",
     "type": "tree",
     "root": {
      "v": 8,
      "l": {
       "v": 3,
       "l": {
        "v": 1
       },
       "r": {
        "v": 6
       }
      },
      "r": {
       "v": 10,
       "r": {
        "v": 14
       }
      }
     }
    },
    {
     "id": "s",
     "type": "stack",
     "items": [
      "main()"
     ],
     "name": "呼叫堆疊",
     "in": "side"
    },
    {
     "id": "b",
     "type": "bits",
     "value": "00001011",
     "weights": true,
     "in": "side"
    },
    {
     "id": "q",
     "type": "queue",
     "items": [
      "A",
      "B"
     ],
     "in": "side"
    },
    {
     "id": "f",
     "type": "flow",
     "steps": [
      "取指令",
      "解碼",
      "執行",
      "寫回"
     ],
     "in": "side"
    }
   ],
   "steps": [
    {
     "caption": "比較相鄰兩格，前面比較大就交換",
     "seq": true,
     "do": [
      {
       "pointer": "a",
       "name": "i",
       "at": 0
      },
      {
       "pointer": "a",
       "name": "j",
       "at": 1
      },
      {
       "compare": "a",
       "i": 0,
       "j": 1
      },
      {
       "swap": "a",
       "i": 0,
       "j": 1
      },
      {
       "push": "s",
       "value": "sort()"
      },
      {
       "enqueue": "q",
       "value": "C"
      }
     ]
    },
    {
     "caption": "往右移一格",
     "seq": true,
     "do": [
      {
       "pointer": "a",
       "name": "i",
       "at": 1
      },
      {
       "pointer": "a",
       "name": "j",
       "at": 2
      },
      {
       "compare": "a",
       "i": 1,
       "j": 2
      },
      {
       "mark": "a",
       "i": 4
      },
      {
       "visit": "t",
       "nodes": [
        8,
        3,
        6
       ]
      },
      {
       "setbits": "b",
       "value": "11110101"
      },
      {
       "dequeue": "q"
      },
      {
       "set": "f",
       "at": 2
      },
      {
       "pop": "s"
      }
     ]
    }
   ]
  }
 },
 {
  "id": "binary",
  "subject": "cs",
  "name": "二補數",
  "spec": {
   "title": "二補數：取反再加一",
   "actors": [
    {
     "id": "b",
     "type": "bits",
     "value": "00000101",
     "weights": true,
     "signed": true,
     "name": "+5"
    },
    {
     "id": "ro",
     "type": "readout",
     "text": "十進位 = {}",
     "watch": "b.dec",
     "digits": 0
    },
    {
     "id": "fl",
     "type": "flow",
     "steps": [
      "寫出 +5",
      "每一位取反",
      "加 1",
      "得到 −5"
     ],
     "at": 0
    }
   ],
   "steps": [
    {
     "caption": "每一位元取反（0 變 1、1 變 0）",
     "do": [
      {
       "setbits": "b",
       "value": "11111010"
      },
      {
       "set": "fl",
       "at": 1
      }
     ]
    },
    {
     "caption": "再加 1，就得到 −5 的二補數",
     "do": [
      {
       "setbits": "b",
       "value": "11111011"
      },
      {
       "set": "fl",
       "at": 3
      }
     ]
    }
   ]
  }
 },
 {
  "id": "transform",
  "subject": "linalg",
  "name": "矩陣變形與列運算",
  "spec": {
   "title": "矩陣就是把空間變形",
   "actors": [
    {
     "id": "pl",
     "type": "plane",
     "x": [
      -5,
      5
     ],
     "y": [
      -3,
      3
     ],
     "basis": true,
     "square": true
    },
    {
     "id": "v",
     "type": "vec",
     "v": [
      1,
      2
     ],
     "label": "$\\vec{v}$"
    },
    {
     "id": "M",
     "type": "matrix",
     "rows": [
      [
       1,
       2,
       5
      ],
      [
       3,
       4,
       6
      ]
     ],
     "name": "$A=$",
     "aug": 2
    },
    {
     "id": "ro",
     "type": "readout",
     "text": "det = {}",
     "watch": "pl.det",
     "digits": 2
    }
   ],
   "steps": [
    {
     "caption": "套用 $\\begin{bmatrix}2&1\\\\0&1\\end{bmatrix}$：格線被推斜、拉長",
     "do": [
      {
       "transform": "pl",
       "matrix": [
        [
         2,
         1
        ],
        [
         0,
         1
        ]
       ]
      }
     ]
    },
    {
     "caption": "$R_2 \\leftarrow R_2-3R_1$",
     "do": [
      {
       "setmatrix": "M",
       "rows": [
        [
         1,
         2,
         5
        ],
        [
         0,
         -2,
         -9
        ]
       ],
       "hlRow": 1
      }
     ]
    }
   ]
  }
 },
 {
  "id": "elimination",
  "subject": "linalg",
  "name": "高斯消去法",
  "spec": {
   "title": "高斯消去法",
   "actors": [
    {
     "id": "M",
     "type": "matrix",
     "rows": [
      [
       2,
       1,
       -1,
       8
      ],
      [
       -3,
       -1,
       2,
       -11
      ],
      [
       -2,
       1,
       2,
       -3
      ]
     ],
     "aug": 3
    },
    {
     "id": "l",
     "type": "list",
     "items": [
      "把第一欄下面消成 0",
      "再消第二欄",
      "回代求解"
     ],
     "shown": 0,
     "in": "side"
    }
   ],
   "steps": [
    {
     "caption": "$R_2\\leftarrow R_2+\\frac{3}{2}R_1$",
     "do": [
      {
       "set": "l",
       "shown": 1
      },
      {
       "setmatrix": "M",
       "rows": [
        [
         2,
         1,
         -1,
         8
        ],
        [
         0,
         "\\frac{1}{2}",
         "\\frac{1}{2}",
         1
        ],
        [
         -2,
         1,
         2,
         -3
        ]
       ],
       "hlRow": 1
      }
     ]
    },
    {
     "caption": "$R_3\\leftarrow R_3+R_1$",
     "do": [
      {
       "setmatrix": "M",
       "rows": [
        [
         2,
         1,
         -1,
         8
        ],
        [
         0,
         "\\frac{1}{2}",
         "\\frac{1}{2}",
         1
        ],
        [
         0,
         2,
         1,
         5
        ]
       ],
       "hlRow": 2
      }
     ]
    },
    {
     "caption": "$R_3\\leftarrow R_3-4R_2$",
     "do": [
      {
       "set": "l",
       "shown": 2
      },
      {
       "setmatrix": "M",
       "rows": [
        [
         2,
         1,
         -1,
         8
        ],
        [
         0,
         "\\frac{1}{2}",
         "\\frac{1}{2}",
         1
        ],
        [
         0,
         0,
         -1,
         1
        ]
       ],
       "hlRow": 2
      }
     ]
    }
   ]
  }
 },
 {
  "id": "overview",
  "subject": "common",
  "name": "重點整理（表格、條列、流程）",
  "spec": {
   "title": "期末重點：三種碰撞",
   "actors": [
    {
     "id": "t",
     "type": "table",
     "head": [
      "類型",
      "動量",
      "動能",
      "恢復係數 $e$"
     ],
     "rows": [
      [
       "完全彈性",
       "守恆",
       "守恆",
       "1"
      ],
      [
       "非彈性",
       "守恆",
       "減少",
       "$0<e<1$"
      ],
      [
       "完全非彈性",
       "守恆",
       "損失最多",
       "0"
      ]
     ],
     "shown": 0
    },
    {
     "id": "l",
     "type": "list",
     "items": [
      "**動量永遠守恆**（沒有外力時）",
      "動能只有完全彈性才守恆",
      "黏在一起＝完全非彈性"
     ],
     "shown": 0
    }
   ],
   "steps": [
    {
     "caption": "先看完全彈性",
     "do": [
      {
       "set": "t",
       "shown": 1
      },
      {
       "set": "l",
       "shown": 1
      }
     ]
    },
    {
     "caption": "再看非彈性",
     "do": [
      {
       "set": "t",
       "shown": 2
      },
      {
       "set": "l",
       "shown": 2
      }
     ]
    },
    {
     "caption": "最後是黏在一起的情況",
     "do": [
      {
       "set": "t",
       "shown": 3,
       "hl": 2
      },
      {
       "set": "l",
       "shown": 3
      }
     ]
    }
   ]
  }
 },
 {
  "id": "sprite",
  "subject": "common",
  "name": "自訂圖形（操作者自己畫）",
  "spec": {
   "title": "操作者自己畫的火箭",
   "actors": [
    {
     "id": "g",
     "type": "ground"
    },
    {
     "id": "r",
     "type": "sprite",
     "at": [
      0,
      0
     ],
     "w": 1.1,
     "label": "火箭",
     "parts": [
      {
       "d": "M0 -60 Q14 -40 14 -10 L14 20 L-14 20 L-14 -10 Q-14 -40 0 -60 Z",
       "stroke": "blue",
       "fill": "blue",
       "fa": 0.18
      },
      {
       "d": "M-14 4 L-28 24 L-14 20 Z M14 4 L28 24 L14 20 Z",
       "stroke": "red",
       "fill": "red",
       "fa": 0.3
      },
      {
       "d": "M0 -30 m-6 0 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0",
       "stroke": "accent"
      }
     ]
    },
    {
     "id": "F",
     "type": "vector",
     "on": "r",
     "from": "t",
     "dir": 90,
     "len": 1.2,
     "label": "推力",
     "show": false
    }
   ],
   "steps": [
    {
     "caption": "點火：推力向上",
     "do": [
      {
       "show": "F"
      }
     ]
    },
    {
     "caption": "升空",
     "do": [
      {
       "hide": "F"
      },
      {
       "move": "r",
       "by": [
        0,
        3.5
       ],
       "dur": 2,
       "ease": "in"
      }
     ]
    }
   ]
  }
 },
{
 "id": "skater",
 "subject": "physics",
 "name": "溜冰選手收手變快（角動量守恆）",
 "spec": {
  "title": "角動量守恆：$I\\omega$ 不變",
  "actors": [
   {
    "id": "g",
    "type": "ground"
   },
   {
    "id": "s",
    "type": "skater",
    "at": [
     0,
     0
    ]
   },
   {
    "id": "w",
    "type": "readout",
    "text": "$\\omega$ = {} 圈/秒",
    "watch": "s.omega"
   },
   {
    "id": "i",
    "type": "readout",
    "text": "$I$ = {}（相對）",
    "watch": "s.I"
   }
  ],
  "steps": [
   {
    "caption": "雙手張開：$I$ 大，轉得慢",
    "do": [
     {
      "show": "all"
     },
     {
      "spin": "s",
      "dur": 3,
      "omega": 0.5
     }
    ]
   },
   {
    "caption": "收手：$I$ 變小，$\\omega$ 變大",
    "do": [
     {
      "spin": "s",
      "arms": 0,
      "dur": 3
     }
    ]
   },
   {
    "caption": "$I_1\\omega_1 = I_2\\omega_2$",
    "do": [
     {
      "spin": "s",
      "dur": 2.5
     }
    ]
   }
  ]
 }
},
{
 "id": "pqueue",
 "subject": "cs",
 "name": "優先佇列：急診室",
 "spec": {
  "title": "優先佇列 (Priority Queue)：急診室",
  "actors": [
   {
    "id": "q",
    "type": "pqueue",
    "name": "急診室病患",
    "items": [
     {
      "v": "A",
      "note": "重症",
      "pri": 1
     },
     {
      "v": "B",
      "note": "中症",
      "pri": 2
     },
     {
      "v": "C",
      "note": "輕症",
      "pri": 3
     }
    ]
   }
  ],
  "steps": [
   {
    "caption": "不是先到先看，是**最嚴重的先看**",
    "do": [
     {
      "show": "all"
     }
    ]
   },
   {
    "caption": "新病患 D 危急：直接排到最前面",
    "do": [
     {
      "insert": "q",
      "value": "D",
      "note": "危急",
      "pri": 0
     }
    ]
   },
   {
    "caption": "取出：永遠拿優先度最高的",
    "do": [
     {
      "extract": "q"
     },
     {
      "frame": "q.A"
     }
    ],
    "seq": true
   }
  ]
 }
},
{
 "id": "heap",
 "subject": "cs",
 "name": "最小堆積：插入與取出",
 "spec": {
  "title": "最小堆積 (Min-Heap)",
  "actors": [
   {
    "id": "h",
    "type": "heap",
    "items": [
     1,
     3,
     5,
     7,
     9
    ]
   },
   {
    "id": "r",
    "type": "text",
    "text": "規則：父節點 ≤ 子節點"
   }
  ],
  "steps": [
   {
    "caption": "最小的永遠在最上面",
    "do": [
     {
      "show": "all"
     },
     {
      "frame": "h.1"
     }
    ]
   },
   {
    "caption": "插入 2：放最後，比父節點小就**往上換**",
    "do": [
     {
      "frame": "h.1",
      "off": true
     },
     {
      "insert": "h",
      "value": 2
     }
    ]
   },
   {
    "caption": "取出最小值：最後一個補上來，再**往下換**",
    "do": [
     {
      "extract": "h"
     }
    ]
   }
  ]
 }
},
{
 "id": "relations",
 "subject": "cs",
 "name": "樹的節點關係",
 "spec": {
  "title": "樹狀結構：節點關係",
  "actors": [
   {
    "id": "t",
    "type": "tree",
    "root": {
     "v": "A",
     "note": "父節點 (Parent)",
     "children": [
      {
       "v": "B",
       "note": "子節點 (Child)"
      },
      {
       "v": "C",
       "note": "子節點 (Child)"
      }
     ]
    },
    "links": [
     [
      "B",
      "C",
      "兄弟節點 (Sibling)"
     ]
    ]
   }
  ],
  "steps": [
   {
    "caption": "A 是 B、C 的父節點",
    "do": [
     {
      "show": "all"
     },
     {
      "frame": "t.A"
     }
    ]
   },
   {
    "caption": "B 和 C 同一個父節點，互為兄弟",
    "do": [
     {
      "frame": "t.A",
      "off": true
     },
     {
      "highlight": [
       "t.B",
       "t.C"
      ]
     }
    ]
   }
  ]
 }
},
{
 "id": "surface3d",
 "subject": "3d",
 "name": "3D 曲面與法向量",
 "spec": {
  "title": "曲面 $z=\\sin x\\cos y$",
  "actors": [
   {
    "id": "s",
    "type": "space3d",
    "objects": [
     {
      "id": "f",
      "type": "surface",
      "fn": "sin(x)*cos(y)",
      "k": 0
     },
     {
      "id": "n",
      "type": "vector",
      "from": [
       0,
       0,
       0
      ],
      "to": [
       0,
       0,
       1.6
      ],
      "label": "$\\vec n$",
      "color": "gold",
      "k": 0
     }
    ]
   }
  ],
  "steps": [
   {
    "caption": "曲面從平面升起來",
    "do": [
     {
      "show": "all"
     },
     {
      "grow": "s.f",
      "dur": 2
     }
    ]
   },
   {
    "caption": "原點的法向量朝上；轉一圈看",
    "do": [
     {
      "grow": "s.n",
      "dur": 1
     },
     {
      "orbit": "s",
      "by": 150,
      "pitch": 38,
      "dur": 3.5
     }
    ]
   }
  ]
 }
},
{
 "id": "revolve3d",
 "subject": "3d",
 "name": "旋轉體體積（圓盤法）",
 "spec": {
  "title": "旋轉體：$y=\\sqrt{x}$ 繞 x 軸",
  "actors": [
   {
    "id": "s",
    "type": "space3d",
    "range": 4,
    "yaw": -62,
    "pitch": 18,
    "objects": [
     {
      "id": "r",
      "type": "revolve",
      "fn": "sqrt(x)",
      "range": [
       0,
       4
      ],
      "k": 0,
      "color": "teal"
     }
    ]
   },
   {
    "id": "f",
    "type": "formula",
    "tex": "V=\\pi\\int_0^4 (\\sqrt{x})^2\\,dx=8\\pi"
   }
  ],
  "steps": [
   {
    "caption": "曲線繞 x 軸掃一圈，每個截面都是圓盤",
    "do": [
     {
      "show": "all"
     },
     {
      "grow": "s.r",
      "dur": 3.5
     }
    ]
   },
   {
    "caption": "把圓盤面積 $\\pi y^2$ 加起來",
    "do": [
     {
      "orbit": "s",
      "by": 70,
      "dur": 2.5
     },
     {
      "highlight": "f"
     }
    ]
   }
  ]
 }
},
{
 "id": "plane3d",
 "subject": "3d",
 "name": "平面與法向量（線代）",
 "spec": {
  "title": "平面 $x+y+z=1$ 與法向量",
  "actors": [
   {
    "id": "s",
    "type": "space3d",
    "range": 2.2,
    "objects": [
     {
      "id": "p",
      "type": "plane",
      "normal": [
       1,
       1,
       1
      ],
      "at": [
       0.333,
       0.333,
       0.333
      ],
      "size": 1.8
     },
     {
      "id": "n",
      "type": "vector",
      "from": [
       0.333,
       0.333,
       0.333
      ],
      "to": [
       1.1,
       1.1,
       1.1
      ],
      "label": "$\\vec n=(1,1,1)$",
      "color": "gold",
      "k": 0
     },
     {
      "type": "point",
      "at": [
       1,
       0,
       0
      ],
      "label": "(1,0,0)",
      "color": "red"
     },
     {
      "type": "point",
      "at": [
       0,
       1,
       0
      ],
      "color": "red"
     },
     {
      "type": "point",
      "at": [
       0,
       0,
       1
      ],
      "color": "red"
     }
    ]
   }
  ],
  "steps": [
   {
    "caption": "平面通過三個截距",
    "do": [
     {
      "show": "all"
     }
    ]
   },
   {
    "caption": "係數 (1,1,1) 就是法向量，垂直平面",
    "do": [
     {
      "grow": "s.n",
      "dur": 1.2
     },
     {
      "orbit": "s",
      "by": -55,
      "dur": 3
     }
    ]
   }
  ]
 }
},
{
 "id": "wave",
 "subject": "physics",
 "name": "行進波與駐波",
 "spec": {
  "title": "行進波 vs 駐波",
  "world": {
   "x": [
    0,
    9
   ],
   "y": [
    -3.6,
    3.2
   ]
  },
  "actors": [
   {
    "id": "a",
    "type": "wave",
    "at": [
     0.5,
     1.7
    ],
    "length": 8,
    "amp": 0.9,
    "wavelength": 2.7,
    "medium": true,
    "label": "行進波"
   },
   {
    "id": "b",
    "type": "wave",
    "at": [
     0.5,
     -1.9
    ],
    "length": 8,
    "amp": 0.9,
    "wavelength": 2.667,
    "kind": "standing",
    "color": "teal",
    "label": "駐波"
   }
  ],
  "steps": [
   {
    "caption": "行進波往右跑；介質的點只上下動",
    "do": [
     {
      "show": "all"
     },
     {
      "run": "a",
      "dur": 4
     }
    ]
   },
   {
    "caption": "駐波不前進，**節點**永遠不動",
    "do": [
     {
      "run": "b",
      "dur": 4
     }
    ]
   }
  ]
 }
},
{
 "id": "flow",
 "subject": "calculus",
 "name": "向量場：旋轉與發散",
 "spec": {
  "title": "向量場 $\\vec F=(-y,\\,x)$",
  "actors": [
   {
    "id": "f",
    "type": "flowfield",
    "fn": [
     "-y",
     "x"
    ],
    "x": [
     -3,
     3
    ],
    "y": [
     -3,
     3
    ]
   },
   {
    "id": "t",
    "type": "list",
    "items": [
     "粒子繞圈：有**旋度**",
     "沒有往外散：散度 = 0"
    ]
   }
  ],
  "steps": [
   {
    "caption": "順著箭頭放粒子",
    "do": [
     {
      "show": "all"
     },
     {
      "run": "f",
      "dur": 5
     }
    ]
   }
  ]
 }
},
{
 "id": "taylor",
 "subject": "calculus",
 "name": "泰勒多項式逼近 sin x",
 "spec": {
  "title": "泰勒多項式逼近 $\\sin x$",
  "actors": [
   {
    "id": "ax",
    "type": "axes",
    "x": [
     -6.5,
     6.5
    ],
    "y": [
     -2.2,
     2.2
    ]
   },
   {
    "id": "s",
    "type": "plot",
    "fn": "sin(x)",
    "color": "grey"
   },
   {
    "id": "p",
    "type": "plot",
    "fn": "x",
    "label": "$P_n(x)$",
    "color": "yellow"
   }
  ],
  "steps": [
   {
    "caption": "一次：$x$",
    "do": [
     {
      "show": "all"
     }
    ]
   },
   {
    "caption": "三次：$x-\\frac{x^3}{6}$",
    "do": [
     {
      "morph": "p",
      "fn": "x-x^3/6"
     }
    ]
   },
   {
    "caption": "五次、七次：越來越貼",
    "do": [
     {
      "morph": "p",
      "fn": "x-x^3/6+x^5/120"
     },
     {
      "morph": "p",
      "fn": "x-x^3/6+x^5/120-x^7/5040"
     }
    ],
    "seq": true
   }
  ]
 }
},
{
 "id": "effects",
 "subject": "common",
 "name": "進場、聚光、慶祝",
 "spec": {
  "title": "進場與聚光效果",
  "actors": [
   {
    "id": "g",
    "type": "ground",
    "y": -1
   },
   {
    "id": "a",
    "type": "box",
    "text": "滑入",
    "at": [
     -3,
     0
    ],
    "show": false
   },
   {
    "id": "b",
    "type": "circle",
    "text": "掉落",
    "at": [
     0,
     0
    ],
    "show": false
   },
   {
    "id": "c",
    "type": "box",
    "text": "彈出",
    "at": [
     3,
     0
    ],
    "show": false
   }
  ],
  "steps": [
   {
    "caption": "三種進場",
    "do": [
     {
      "show": "a",
      "how": "slide"
     },
     {
      "show": "b",
      "how": "drop"
     },
     {
      "show": "c",
      "how": "pop"
     }
    ]
   },
   {
    "caption": "聚光：講到哪裡亮哪裡",
    "do": [
     {
      "spotlight": "b"
     }
    ]
   },
   {
    "caption": "答對了！",
    "do": [
     {
      "spotlight": "off"
     },
     {
      "burst": "b"
     }
    ]
   },
   {
    "caption": "縮小消失",
    "do": [
     {
      "hide": "c",
      "how": "shrink"
     }
    ]
   }
  ]
 }
}
];
