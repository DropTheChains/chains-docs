---
title: Oracle 数据类型
sidebar_label: 06 Oracle数据类型
description: 从 USERS 表出发，学习 Oracle 各种列类型的取值范围、存储方式和选型，动手验证中文长度、金额精度和日期查询。
---

在[第 4 篇](<./04 表空间  用户  权限.md>)中，我们使用 `ORCLSTART` 用户创建了 `USERS` 表。先把两个字段单独拿出来看。

```sql
id   NUMBER       NOT NULL,
name VARCHAR2(50) NOT NULL
```

如果给这张表插入一条记录，编号填 `0012`，姓名填 30 个汉字，会发生什么？

- 编号用 `NUMBER` 存，读出来的数值是 `12`。如果前面的两个 0 有业务含义，应该用字符类型。
- 姓名能否存下，要看这个 `50` 指的是字节还是字符，还要看数据库字符集。

这两个问题都可以直接在 PL/SQL Developer 的 SQL 窗口里验证。本文沿用前面安装的 **Oracle 11g**，先讲建表能用的全部内置 SQL 类型，再介绍对象、集合、Oracle 提供的专用类型、PL/SQL 类型和新版本的变化。

## 一、先查自己的表是怎么定义的

使用建表的用户登录，执行下面的查询。没有建过 `USERS` 表也可以继续，后面的 `SELECT ... FROM dual` 都能单独执行。`DUAL` 是 Oracle 提供的一张单行表，适合验证表达式。

```sql
SELECT column_name, data_type, data_length, char_length, char_used,
       data_precision, data_scale, nullable
FROM user_tab_columns
WHERE table_name = 'USERS'
ORDER BY column_id;
```

| 字段 | 看什么 |
| --- | --- |
| `COLUMN_NAME`、`DATA_TYPE` | 列名和类型。没有加双引号创建的名称，Oracle 默认按大写保存 |
| `DATA_LENGTH` | 列的字节长度。对于变长字符列，这是最大字节长度，实际值可能短得多 |
| `CHAR_LENGTH`、`CHAR_USED` | 字符列声明的长度和单位。`B` 表示字节，`C` 表示字符 |
| `DATA_PRECISION`、`DATA_SCALE` | 数值的精度与标度。只写 `NUMBER` 时，这两项通常为空 |
| `NULLABLE` | `N` 表示该列不允许为空 |

如果 `NAME` 这一行的 `CHAR_USED` 为 `B`，那么 `VARCHAR2(50)` 在这张表里就是 `VARCHAR2(50 BYTE)`。还可以查一下服务端版本、字符集以及当前会话创建新列时的默认长度单位。

```sql
SELECT banner FROM v$version WHERE banner LIKE 'Oracle%';

SELECT parameter, value
FROM nls_database_parameters
WHERE parameter IN ('NLS_CHARACTERSET', 'NLS_NCHAR_CHARACTERSET');

SELECT value FROM nls_session_parameters
WHERE parameter = 'NLS_LENGTH_SEMANTICS';
```

这里要区分三个设置。第 3 篇配置的 `NLS_LANG` 涉及客户端字符集，`NLS_CHARACTERSET` 决定普通字符列使用的数据库字符集，`NLS_LENGTH_SEMANTICS` 影响省略长度单位时新建列的定义。修改当前会话的默认值不会改变已有列。

## 二、字符类型

### CHAR、VARCHAR2、NCHAR、NVARCHAR2

| 类型 | 长度特点 | 11g SQL 列上限 | 典型用途 |
| --- | --- | --- | --- |
| `CHAR(n)` | 定长，右侧补空格。省略长度默认为 1 | 2000 字节 | 固定长度的代码，如 `CN`、`JP` |
| `VARCHAR2(n)` | 变长，必须指定长度，保留输入的尾部空格 | 4000 字节 | 姓名、电话、地址、工单编号 |
| `NCHAR(n)` | 定长，按字符声明，使用国家字符集 | 2000 字节 | 需要用国家字符集保存的固定长度文本 |
| `NVARCHAR2(n)` | 变长，按字符声明，使用国家字符集 | 4000 字节 | 需要用国家字符集保存的变长文本 |

`CHAR` 和 `VARCHAR2` 使用数据库字符集。数据库字符集已经是 `AL32UTF8` 时，普通中文字段通常用 `VARCHAR2` 就可以。`NCHAR` 和 `NVARCHAR2` 使用 `NLS_NCHAR_CHARACTERSET` 指定的国家字符集。即使按字符声明，仍然受总字节数的限制。

### 50 个字节到底能放多少个汉字

```sql
SELECT LENGTH('张三') AS char_count,
       LENGTHB('张三') AS byte_count,
       LENGTH(CAST('AB' AS CHAR(5))) AS fixed_len,
       LENGTH(CAST('AB' AS VARCHAR2(5))) AS variable_len
FROM dual;
```

以客户端能正确传入这两个汉字为前提，预期结果如下。

| 数据库字符集 | 字符数 | 字节数 | 定长结果 | 变长结果 |
| --- | ---: | ---: | ---: | ---: |
| `AL32UTF8` | 2 | 6 | 5 | 2 |
| `ZHS16GBK` | 2 | 4 | 5 | 2 |

在 `AL32UTF8` 下，像“张”这样的常用汉字占 3 字节，30 个就要 90 字节。写入 `VARCHAR2(50 BYTE)` 会报 `ORA-12899`，写入 `VARCHAR2(50 CHAR)` 则可以。这里的 `CHAR` 是长度单位，列本身仍是变长的。

### 空字符串、空格和 NULL

```sql
SELECT CASE WHEN '' IS NULL THEN 1 ELSE 0 END AS empty_is_null,
       LENGTH(' ') AS space_len,
       LENGTH(NULL) AS null_len
FROM dual;
```

结果依次为 `1`、`1`、`NULL`。在 Oracle 11g 里，给 `NAME` 写入空字符串会触发非空约束，但写入一个空格可以通过。要查找缺失值用 `IS NULL`，如果还要找出全是普通空格的姓名，可以用 `TRIM(name) IS NULL`。

> 新建字段建议写 `VARCHAR2`。Oracle 目前把 `VARCHAR` 当作它的同义词，但保留了未来改变语义的可能。

## 三、数值类型

### NUMBER(p, s)

`p` 表示精度，即有效十进制数字的最大位数，范围是 1 到 38。`s` 表示标度，决定数值在哪一位舍入，范围是 -84 到 127。正负号和小数点不计入精度。

假设要保存用户余额，字段定义为 `NUMBER(5,2)`。一共 5 位，其中 2 位留给小数，整数部分最多 3 位，能保存的值从 `-999.99` 到 `999.99`。

```sql
SELECT CAST(12.345 AS NUMBER(5,2)) AS amount,
       CAST(12.6 AS NUMBER(5)) AS units,
       CAST(1256 AS NUMBER(5,-2)) AS hundreds,
       CAST(0.01234 AS NUMBER(3,4)) AS fraction
FROM dual;
```

| 定义 | 示例结果 | 原因 |
| --- | --- | --- |
| `NUMBER(5,2)` | `12.35` | 保留两位小数，第三位参与舍入 |
| `NUMBER(5)` | `13` | 相当于 `NUMBER(5,0)`，会舍入到整数 |
| `NUMBER(5,-2)` | `1300` | 标度为负数，舍入到百位 |
| `NUMBER(3,4)` | `0.0123` | 标度可以大于精度，小数点后第一位必须为 0 |

**先舍入，再检查精度。** 给 `NUMBER(5,2)` 列插入 `999.995`，舍入后变成 `1000.00`，整数部分放不下，插入会报 `ORA-01438`。

回到前面的 `USERS.ID`。单写 `NUMBER` 没有限定为整数，存入 `12.5` 也可以。如果编号只取正整数，可以定义为 `NUMBER(12,0) CHECK (id > 0)`，再配合主键约束。注意，小数输入仍可能先被舍入，若要拒绝这类输入，应在转换前校验。

### FLOAT、BINARY_FLOAT、BINARY_DOUBLE

| 类型 | 精度及存储 | 怎么选 |
| --- | --- | --- |
| `NUMBER` | 十进制，变长，通常按最多 38 位有效数字设计 | 余额、单价、数量等要求十进制精确计算的字段 |
| `FLOAT(p)` | `NUMBER` 的子类型，精度用二进制位表示，范围 1 到 126，默认 126 | 兼容使用二进制精度声明的数值定义 |
| `BINARY_FLOAT` | 32 位二进制浮点数，4 字节，约 6 至 7 位十进制有效数字 | 允许近似值的采样数据 |
| `BINARY_DOUBLE` | 64 位二进制浮点数，8 字节，约 15 至 16 位十进制有效数字 | 精度要求更高的科学计算 |

二进制浮点数可以表示无穷大和 `NaN`，但像十进制的 `0.1` 这样的值无法用有限位二进制精确表示。金额通常选 `NUMBER(12,2)`，如果业务需要更细的计价单位，就按业务调整标度。

### 从其他数据库迁移时常见的写法

Oracle 识别一些 ANSI 类型名。执行建表语句后再查 `USER_TAB_COLUMNS`，就能看到转换后的类型。

| 建表语句中的写法 | Oracle 对应类型 |
| --- | --- |
| `CHARACTER(n)`、`CHAR(n)` | `CHAR(n)` |
| `CHARACTER VARYING(n)`、`CHAR VARYING(n)`、`VARCHAR(n)` | `VARCHAR2(n)` |
| `NATIONAL CHARACTER(n)`、`NATIONAL CHAR(n)` | `NCHAR(n)` |
| `NATIONAL CHARACTER VARYING(n)`、`NATIONAL CHAR VARYING(n)`、`NCHAR VARYING(n)` | `NVARCHAR2(n)` |
| `DEC(p,s)`、`DECIMAL(p,s)`、`NUMERIC(p,s)` | `NUMBER(p,s)` |
| `INT`、`INTEGER`、`SMALLINT` | `NUMBER(38,0)`，不能由名字推断占 2 或 4 字节 |
| `DOUBLE PRECISION`、`REAL` | 分别对应 `FLOAT(126)`、`FLOAT(63)` |

## 四、日期、时间和时间间隔

注册时间回答“什么时候注册”，登录耗时回答“持续了多久”。前者是时间点，后者是时间间隔。

| 类型 | 保存的内容 | 使用场景 |
| --- | --- | --- |
| `DATE` | 年、月、日、时、分、秒，固定 7 字节，无时区 | 注册时间、生日 |
| `TIMESTAMP(p)` | 日期时间和小数秒，无时区 | `TIMESTAMP(3)` 保存到毫秒 |
| `TIMESTAMP(p) WITH TIME ZONE` | 日期时间和时区偏移量或时区地区 | 需要保留来源时区的跨地区事件 |
| `TIMESTAMP(p) WITH LOCAL TIME ZONE` | 按数据库时区规范化存储，查询时转换到会话时区 | 同一事件由各地用户按各自时区查看，不保留原时区 |
| `INTERVAL YEAR(y) TO MONTH` | 年、月组成的时长 | 会员有效期 1 年 6 个月 |
| `INTERVAL DAY(d) TO SECOND(p)` | 天、时、分、秒和小数秒组成的时长 | 工单处理耗时、任务执行时长 |

小数秒精度 `p` 取 0 到 9，默认 6。年和天的前导精度 `y`、`d` 取 0 到 9，默认 2。要记录 365 天，应显式写 `INTERVAL DAY(3) TO SECOND`。Oracle 11g 没有独立的 `TIME` 或 `DATETIME` 列类型。

### 为什么 DATE 查询出来只有年月日

第 3 篇设置过 `NLS_DATE_FORMAT`。客户端显示的日期格式可能隐藏时分秒，执行下面这条 SQL 就能看到区别。

```sql
SELECT TO_CHAR(t, 'YYYY-MM-DD') AS short_time,
       TO_CHAR(t, 'YYYY-MM-DD HH24:MI:SS') AS full_time
FROM (
    SELECT TO_DATE('2026-12-14 14:30:25', 'YYYY-MM-DD HH24:MI:SS') AS t
    FROM dual
);
```

同一个值，第一列显示 `2026-12-14`，第二列显示 `2026-12-14 14:30:25`。`TO_DATE` 把文本按指定格式解析成日期，`TO_CHAR` 把日期格式化成文本。

如果要查当天注册的全部用户，条件写成 `created_at = DATE '2026-12-14'` 只会命中零点整。用下面这个范围就能包含当天所有时刻，也能避免漏掉最后一秒内的毫秒数据。

```sql
-- 第八节建好练习表后可以执行
SELECT user_id, user_name
FROM user_type_demo
WHERE created_at >= DATE '2026-12-14'
  AND created_at <  DATE '2026-12-15';
```

### 时间点之间如何计算

```sql
SELECT DATE '2026-12-15' - DATE '2026-12-14' AS days,
       TIMESTAMP '2026-12-14 10:01:02.500'
         - TIMESTAMP '2026-12-14 10:00:00' AS elapsed,
       DATE '2026-12-14' + INTERVAL '1-6' YEAR TO MONTH AS expires_at,
       TIMESTAMP '2026-12-14 10:00:00'
         + INTERVAL '0 00:15:00' DAY TO SECOND AS deadline
FROM dual;
```

两个 `DATE` 相减得到以天为单位的数值，这里是 1。两个 `TIMESTAMP` 相减得到时间间隔，这里是 1 分 2.5 秒。后两列分别把日期推后 1 年 6 个月、把时间推后 15 分钟。按月计算遇到目标月份没有对应日期时要留意月末规则，例如 1 月 31 日加一个月可以考虑用 `ADD_MONTHS`。

### 带时区的时间怎么比较

```sql
SELECT DBTIMEZONE, SESSIONTIMEZONE,
       CASE WHEN TIMESTAMP '2026-12-14 10:00:00 +08:00'
               = TIMESTAMP '2026-12-14 11:00:00 +09:00'
            THEN 'SAME' ELSE 'DIFFERENT' END AS result
FROM dual;
```

结果为 `SAME`。两个时间换算到 UTC 都是当天 02:00。只有普通 `TIMESTAMP` 时，数据库无法从值本身知道录入者使用的时区。

## 五、二进制、大对象和旧类型

假设用户上传了一张头像。可以把图片内容直接写入数据库，也可以让数据库记录服务器上已有文件的位置。这两种方式决定了备份时要不要另外复制图片文件。

| 类型 | 存什么 | 适合的场景 |
| --- | --- | --- |
| `RAW(n)` | 变长二进制数据，11g 最多 2000 字节，不做字符集转换 | 16 字节标识符、二进制摘要 |
| `BLOB` | 数据库管理的二进制大对象 | 图片、PDF、压缩包 |
| `CLOB` | 使用数据库字符集的字符大对象 | 长篇备注、日志正文、SQL 脚本 |
| `NCLOB` | 使用国家字符集的字符大对象 | 需要国家字符集的长文本 |
| `BFILE` | 指向数据库服务器外部文件的定位器，通过该定位器只读访问 | 已由文件系统管理的大文件，备份时要单独处理 |
| `LONG` | 旧式变长文本，最大约 2 GB | 维护旧表，新表优先使用 `CLOB` |
| `LONG RAW` | 旧式变长二进制，最大约 2 GB | 维护旧表，新表优先使用 `BLOB` |

11g 的内部大对象容量上限按 `(4 GB - 1) × 数据库块大小` 计算，常见 8 KB 块对应约 32 TB。`BFILE` 上限为 4 GB，还受文件系统限制。`LONG` 和 `LONG RAW` 限制较多，一张表合计最多有一个这样的列。

```sql
SELECT RAWTOHEX(HEXTORAW('00FF10')) AS hex_text,
       UTL_RAW.LENGTH(HEXTORAW('00FF10')) AS byte_count,
       DBMS_LOB.GETLENGTH(TO_CLOB('张三')) AS char_count
FROM dual;
```

`00FF10` 看起来有 6 个字符，每两位十六进制表示一个字节，实际是 3 字节。`DBMS_LOB.GETLENGTH` 对 `CLOB` 返回字符数，这里为 2，对 `BLOB` 则返回字节数。

`BFILENAME('PHOTO_DIR', 'user01.jpg')` 可以构造一个 `BFILE` 定位器。`PHOTO_DIR` 是数据库中的目录对象，指向**数据库服务器**的目录。只在运行 PL/SQL Developer 的电脑上放一张同名图片，服务端读不到它。

## 六、ROWID 和 UROWID

```sql
SELECT u.ROWID AS row_address, u.id, u.name
FROM users u
WHERE ROWNUM <= 5;
```

- `ROWID` 既是数据类型，也是可以在查询中使用的伪列。普通堆表的扩展物理行地址包含数据对象号、相对文件号、块号和块内行号。
- `UROWID` 能表示物理行地址和逻辑行地址，索引组织表的逻辑行地址就是一个例子。列长度默认和最大均为 4000 字节。
- `ROWNUM` 是查询分配的行序号，上面的条件只取最多 5 行。

表移动、行移动等操作可能改变物理地址。业务系统应使用稳定的主键关联用户，避免把 `ROWID` 当作永久用户编号。

## 七、对象、集合和 Oracle 提供的专用类型

### 用户自定义 SQL 类型

有时一个值本身还有结构，例如地址由城市和街道组成，一个用户又可能留下多个联系电话。Oracle 可以把这些结构单独定义成类型。

| 类型 | 如何理解 | 示例 |
| --- | --- | --- |
| `OBJECT` | 把多个属性和可选的方法组合成一个对象 | 地址包含城市、街道两个属性 |
| `REF` | 保存对行对象的引用 | `REF address_t` 指向某个地址对象 |
| `VARRAY(n)` | 元素同类型，有顺序，有最大元素个数 | 最多存 3 个电话 |
| 嵌套表 `TABLE OF` | 元素同类型，没有声明固定个数上限，查询时不保证顺序 | 一组联系方式 |

以下是可选练习，需要 `CREATE TYPE` 权限。使用 PL/SQL Developer 的 SQL 窗口时逐条执行。使用 SQL*Plus 脚本时，每条类型定义后另起一行输入 `/`。

```sql
CREATE TYPE address_t AS OBJECT (
    city   VARCHAR2(30 CHAR),
    street VARCHAR2(80 CHAR)
);
```

```sql
CREATE TYPE phones_t AS VARRAY(3) OF VARCHAR2(20 CHAR);
```

```sql
CREATE TYPE tags_t AS TABLE OF VARCHAR2(30 CHAR);
```

```sql
SELECT column_value AS phone
FROM TABLE(phones_t('010-12345678', '021-12345678'));
```

最后一条语句把集合展开成两行。若每个电话还需要单独记录验证状态、创建时间和所属用户，建一张用户电话明细表往往更便于查询和维护。

### Oracle 提供的专用类型

以下按用途归类。具体可用类型与已安装组件、版本以及访问权限有关。

| 类型 | 用途 |
| --- | --- |
| `XMLTYPE` | 存储和查询 XML 文档，可按节点提取内容 |
| `URITYPE`、`HTTPURITYPE`、`DBURITYPE`、`XDBURITYPE` | 表示通用资源地址、Web 资源、数据库内容和 XML DB 资源 |
| `SYS.ANYTYPE`、`SYS.ANYDATA`、`SYS.ANYDATASET` | 分别描述一个类型、带类型信息的单个值、同类型的一组值 |
| `SDO_GEOMETRY`、`SDO_TOPO_GEOMETRY`、`SDO_GEORASTER` | 空间几何、拓扑关系、栅格影像 |
| `ORDImage`、`ORDAudio`、`ORDVideo`、`ORDDoc`、`ORDDicom` | 旧版 Oracle Multimedia 组件中的图像、音频、视频、文档和医学影像对象 |
| `ORDImageSignature` | 旧版图像签名类型，11g 已标记为弃用 |
| `SI_StillImage`、`SI_Color`、`SI_AverageColor`、`SI_ColorHistogram` | 表示静态图像、颜色、平均颜色和颜色直方图 |
| `SI_PositionalColor`、`SI_Texture`、`SI_FeatureList` | 描述图像各区域的颜色、纹理和带权重的特征列表 |
| `Expression` | 11g Expression Filter 组件的虚拟类型，通过给 `VARCHAR2` 列关联属性集来管理条件表达式 |

自定义类型和组件类型可以继续扩展。想知道当前账号实际能访问哪些类型，可查询 `ALL_TYPES`。该视图主要列出命名类型，不能用它判断 `NUMBER`、`DATE` 等内置类型是否可用。

```sql
SELECT owner, type_name, typecode
FROM all_types
WHERE owner IN (USER, 'SYS', 'MDSYS', 'ORDSYS')
ORDER BY owner, type_name;
```

## 八、动手建一张用户资料练习表

使用有建表权限和表空间配额的练习账号。下面新建 `USER_TYPE_DEMO`，不会改动前面的 `USERS` 表。建表属于 DDL，会触发隐式提交，执行前先处理好当前会话中未提交的事务。

```sql
CREATE TABLE user_type_demo (
    user_id      NUMBER(12,0) PRIMARY KEY,
    user_code    VARCHAR2(12 CHAR) NOT NULL UNIQUE,
    user_name    VARCHAR2(50 CHAR) NOT NULL,
    enabled      CHAR(1) DEFAULT 'Y' NOT NULL CHECK (enabled IN ('Y','N')),
    balance      NUMBER(12,2) DEFAULT 0 NOT NULL,
    created_at   DATE DEFAULT SYSDATE NOT NULL,
    last_login   TIMESTAMP(3) WITH TIME ZONE,
    request_id   RAW(16) DEFAULT SYS_GUID(),
    profile_text CLOB,
    avatar       BLOB
);
```

```sql
INSERT INTO user_type_demo
    (user_id, user_code, user_name, balance, created_at, last_login, profile_text)
VALUES
    (12, '0012', '张三', 19.995,
     TO_DATE('2026-12-14 14:30:25', 'YYYY-MM-DD HH24:MI:SS'),
     TIMESTAMP '2026-12-14 14:31:00.123 +08:00',
     '第一次登录');
```

在同一会话中查询刚插入的记录。

```sql
SELECT user_id, user_code, user_name, enabled,
       TO_CHAR(balance, 'FM9999999990.00') AS amount,
       TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI:SS') AS registered,
       TO_CHAR(last_login, 'HH24:MI:SS.FF3 TZH:TZM') AS login_time,
       LENGTH(RAWTOHEX(request_id)) AS hex_length
FROM user_type_demo
WHERE user_id = 12;
```

| 检查项 | 预期结果 | 对应知识点 |
| --- | --- | --- |
| `USER_ID`、`USER_CODE` | `12`、`0012` | 数值与字符编号的差别 |
| `ENABLED` | `Y` | 插入时省略了此列，使用默认值 |
| `AMOUNT` | `20.00` | 数值列负责舍入，`TO_CHAR` 负责显示两位小数 |
| `REGISTERED` | `2026-12-14 14:30:25` | `DATE` 保存到秒 |
| `LOGIN_TIME` | `14:31:00.123 +08:00` | 时间带有毫秒和时区偏移量 |
| `HEX_LENGTH` | `32` | `SYS_GUID()` 返回 16 字节，转成十六进制需要 32 个字符 |

如果只做一次练习，可以在未开启自动提交且该会话没有其他待保留修改时执行 `ROLLBACK`，撤销刚才的插入，已创建的表仍然存在。要保留数据则执行 `COMMIT`。重复插入同一个主键会触发唯一性约束。

## 九、PL/SQL 变量和表字段有什么区别

PL/SQL Developer 是我们使用的客户端。SQL 负责定义和操作表，PL/SQL 可以在程序块里声明变量、循环和处理异常。能在程序里声明的变量类型，未必能写进 11g 的建表语句。

| PL/SQL 类型或写法 | 用途 |
| --- | --- |
| `BOOLEAN` | 取值为 `TRUE`、`FALSE` 或 `NULL`。11g 表字段可用前面的 `CHAR(1)` 加约束代替 |
| `PLS_INTEGER`、`BINARY_INTEGER` | 有符号 32 位整数，常用于循环和计数 |
| `SIMPLE_INTEGER`、`SIMPLE_FLOAT`、`SIMPLE_DOUBLE` | 分别是三种数值类型的非空子类型 |
| `NATURAL`、`POSITIVE`、`NATURALN`、`POSITIVEN`、`SIGNTYPE` | 非负整数、正整数、对应的非空子类型，以及取值限制为 -1、0、1 的整数子类型 |
| `RECORD`、`%ROWTYPE` | 自定义一组字段，或沿用某张表、某个游标的一整行结构 |
| `%TYPE` | 沿用已有列或变量的类型，避免手写两份长度定义 |
| 关联数组 `INDEX BY`、嵌套表、`VARRAY` | 三类集合，关联数组常用整数或字符串作下标 |
| `REF CURSOR`、`SYS_REFCURSOR` | 用游标变量传递查询结果集 |
| `REF`、`LOB` 定位器 | 分别引用对象和大对象数据，游标引用与对象引用用途不同 |

例如，用户编号沿用练习表里的列类型，程序内部用布尔值判断用户是否存在。下面的匿名块可以在 SQL 窗口中单独执行，在 DBMS Output 面板查看输出。

```sql
DECLARE
    v_id     user_type_demo.user_id%TYPE := 12;
    v_count  PLS_INTEGER;
    v_found  BOOLEAN;
BEGIN
    SELECT COUNT(*) INTO v_count
    FROM user_type_demo WHERE user_id = v_id;

    v_found := (v_count > 0);
    IF v_found THEN
        DBMS_OUTPUT.PUT_LINE('找到用户');
    ELSE
        DBMS_OUTPUT.PUT_LINE('没有找到用户');
    END IF;
END;
```

还有一个常见误区。11g 的 PL/SQL 局部变量 `VARCHAR2` 最多可以容纳 32767 字节，但 11g 表里的 `VARCHAR2` 列上限仍是 4000 字节。程序变量装得下的数据，写进表时仍可能超长。

## 十、新版本增加了哪些选择

第 5 篇的配置中出现过不同版本的客户端路径。下表要按连接的**数据库服务端**版本和兼容性设置来看。以下写法不应直接复制到前面的 11g 练习表里。

| 版本 | 新增能力 | 示例与注意事项 |
| --- | --- | --- |
| 12c 起 | 扩展字符和二进制列 | 启用 `MAX_STRING_SIZE=EXTENDED` 后，`VARCHAR2`、`NVARCHAR2`、`RAW` 的字节上限可达 32767。默认 `STANDARD` 仍沿用原上限 |
| 12.1.0.2 起 | SQL/JSON 支持 | 可用 `CLOB`、`VARCHAR2` 或 `BLOB` 保存 JSON，并用 `IS JSON` 约束校验格式 |
| 21c 起 | 原生 `JSON` 类型 | `payload JSON` 以原生二进制格式保存 JSON，要求 `COMPATIBLE` 至少为 20 |
| 23ai | SQL 布尔列 | `enabled BOOLEAN DEFAULT TRUE NOT NULL` 可以直接表达启用和停用 |
| 23ai | 向量类型 | `embedding VECTOR(768, FLOAT32)` 保存 768 维向量，用于相似度检索。维度应与实际模型输出一致 |

遇到新字段时，可以先问自己三个问题。这个值要参与计算，还是要保留原样？长度按字节还是字符限制？时间需要精确到哪一位，是否需要保留时区？把这三点写清楚，再去选择列类型，通常就能避开前面大部分问题。

## 参考资料

- [Oracle 11g Release 2 SQL 数据类型总表](https://docs.oracle.com/cd/E11882_01/server.112/e41084/sql_elements001.htm)
- [Oracle 11g PL/SQL 数据类型](https://docs.oracle.com/html/B28370_05/datatypes.htm)
- [Oracle 19c SQL 数据类型、兼容类型和专用类型](https://docs.oracle.com/en/database/oracle/oracle-database/19/sqlrf/Data-Types.html)
- [Oracle 21c SQL 数据类型与原生 JSON](https://docs.oracle.com/en/database/oracle/oracle-database/21/sqlrf/Data-Types.html)
- [Oracle 23ai SQL 新特性](https://docs.oracle.com/en/learn/db23ai-sql-features/)
- [Oracle AI Database SQL 数据类型总表](https://docs.oracle.com/en/database/oracle/oracle-database/26/sqlrf/Data-Types.html)
