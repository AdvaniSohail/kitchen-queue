IF OBJECT_ID(N'dbo.Orders', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Orders (
        Id int IDENTITY(1,1) NOT NULL PRIMARY KEY,
        TableLabel nvarchar(30) NOT NULL,
        Items nvarchar(200) NOT NULL,
        Status varchar(12) NOT NULL CHECK (Status IN ('Queued', 'Preparing', 'Ready', 'Completed'))
    );

    INSERT INTO dbo.Orders (TableLabel, Items, Status) VALUES
        (N'Table 4', N'Garden sandwich and iced tea', 'Queued'),
        (N'Table 7', N'Tomato soup', 'Preparing');
END;
