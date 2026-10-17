---
title: Python基础语法
sidebar_position: 2
---
## 标识符

- 第一个字符必须以字母（a-z, A-Z）或下划线 _ 。
- 标识符的其他的部分由字母、数字和下划线组成。
- 标识符对大小写敏感，count 和 Count 是不同的标识符。
- 标识符对长度无硬性限制，但建议保持简洁（一般不超过 20 个字符）。
- 禁止使用保留关键字，如 if、for、class 等不能作为标识符。


```
"""

文档字符串

文档字符串（docstring）：用于描述模块、函数、类或方法的功能、参数和返回值，帮助其他程序员理解如何使用这些代码实体，并可被Python内置函数help()调用生成文档提示

"""

```


## import 与 from...import

- 在 python 用 import 或者 from...import 来导入相应的模块。

- 将整个模块(somemodule)导入，格式为： import somemodule

- 从某个模块中导入某个函数,格式为： from somemodule import somefunction

- 从某个模块中导入多个函数,格式为： from somemodule import firstfunc, secondfunc, thirdfunc

- 将某个模块中的全部函数导入，格式为： from somemodule import *



